import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { gzipSync } from "node:zlib";

import {
  normalizeVersion,
  releaseTag,
  stageNpmPackages,
} from "../../../scripts/build-npm-packages.mjs";
import { targets } from "../lib/targets.js";

function makeMultiFileTarGz(entries) {
  const chunks = [];
  for (const [entryName, payloadBuffer] of entries) {
    const header = Buffer.alloc(512, 0);
    header.write(entryName, 0, "utf8");
    header.write("0000755\0", 100, "ascii");
    header.write("0000000\0", 108, "ascii");
    header.write("0000000\0", 116, "ascii");
    header.write(`${payloadBuffer.length.toString(8).padStart(11, "0")}\0`, 124, "ascii");
    header.write("00000000000\0", 136, "ascii");
    header.fill(0x20, 148, 156);
    header[156] = 0x30;
    header.write("ustar\0", 257, "ascii");
    header.write("00", 263, "ascii");
    let checksum = 0;
    for (let i = 0; i < 512; i += 1) {
      checksum += header[i];
    }
    header.write(`${checksum.toString(8).padStart(6, "0")}\0 `, 148, "ascii");
    const paddedSize = Math.ceil(payloadBuffer.length / 512) * 512;
    const body = Buffer.alloc(paddedSize, 0);
    payloadBuffer.copy(body, 0);
    chunks.push(header, body);
  }
  chunks.push(Buffer.alloc(1024, 0));
  return gzipSync(Buffer.concat(chunks));
}

test("release versions and dist tags are deterministic", () => {
  assert.equal(normalizeVersion("v0.1.0-alpha.2"), "0.1.0-alpha.2");
  assert.equal(normalizeVersion("0.1.0"), "0.1.0");
  assert.equal(releaseTag("0.1.0"), "latest");
  assert.equal(releaseTag("0.1.0-alpha.2"), "next");
  assert.throws(() => normalizeVersion("latest"), /Invalid npm release version/);
});

test("Mneko runtime tarballs become pinned npm platform aliases with bundled engines", async (t) => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "mneko-npm-packages-"));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  const dist = path.join(temporary, "dist");
  await mkdir(dist, { recursive: true });

  for (const target of targets) {
    const entries = [
      [target.binary, Buffer.from(`mnekod:${target.id}`, "utf8")],
      [target.engines[0], Buffer.from(`index:${target.id}`, "utf8")],
      [target.engines[1], Buffer.from(`horizon:${target.id}`, "utf8")],
    ];
    const archive = path.join(
      dist,
      `mneko-runtime-v0.1.0-alpha.2-${target.goos}-${target.goarch}.tar.gz`,
    );
    await writeFile(archive, makeMultiFileTarGz(entries));
  }

  const output = path.join(dist, "npm");
  const manifest = await stageNpmPackages({
    version: "v0.1.0-alpha.2",
    distDirectory: dist,
    outputDirectory: output,
  });

  assert.equal(manifest.packages.length, 7);
  assert.equal(manifest.packages.at(-1).kind, "cli");
  assert.equal(manifest.packages.at(-1).tag, "next");
  assert.equal(manifest.packages[0].tag, `next-${targets[0].id}`);

  const notice = await readFile(new URL("../NOTICE.md", import.meta.url), "utf8");
  for (const artifact of manifest.packages) {
    assert.equal(await readFile(path.join(artifact.directory, "NOTICE.md"), "utf8"), notice);
    const metadata = JSON.parse(await readFile(path.join(artifact.directory, "package.json"), "utf8"));
    assert.equal(metadata.license, "UNLICENSED");
    assert.equal(metadata.homepage, "https://github.com/mnemon-dev/mneko-release");
    assert.ok(metadata.files.includes("NOTICE.md"), `${artifact.id ?? "cli"} excludes NOTICE.md`);
  }

  const cli = JSON.parse(await readFile(path.join(output, "cli", "package.json"), "utf8"));
  assert.equal(cli.name, "@mnemon-dev/mneko");
  assert.equal(cli.version, "0.1.0-alpha.2");
  assert.equal(cli.private, undefined);
  assert.deepEqual(cli.bin, {
    mneko: "bin/mneko.js",
    mnekod: "bin/mnekod.js",
    mnekoctl: "bin/mnekoctl.js",
  });
  assert.equal(
    cli.optionalDependencies["@mnemon-dev/mneko-darwin-arm64"],
    "npm:@mnemon-dev/mneko@0.1.0-alpha.2-darwin-arm64",
  );

  const linuxPkg = JSON.parse(
    await readFile(path.join(output, "linux-x64", "package.json"), "utf8"),
  );
  assert.equal(linuxPkg.name, "@mnemon-dev/mneko");
  assert.equal(linuxPkg.version, "0.1.0-alpha.2-linux-x64");
  assert.deepEqual(linuxPkg.os, ["linux"]);
  assert.deepEqual(linuxPkg.cpu, ["x64"]);
  assert.equal(
    await readFile(path.join(output, "linux-x64", "bin", "mnekod"), "utf8"),
    "mnekod:linux-x64",
  );
  assert.equal(
    await readFile(path.join(output, "linux-x64", "bin", "mnemon-index"), "utf8"),
    "index:linux-x64",
  );
  assert.equal(
    await readFile(path.join(output, "linux-x64", "bin", "mnemon-horizon"), "utf8"),
    "horizon:linux-x64",
  );
  assert.equal(
    await readFile(path.join(output, "win32-x64", "bin", "mnekod.exe"), "utf8"),
    "mnekod:win32-x64",
  );
});

test("Pi releases require and ship the native Node executable on all six platforms", async (t) => {
  const dist = await mkdtemp(path.join(os.tmpdir(), "mneko-pi-package-"));
  t.after(() => rm(dist, { recursive: true, force: true }));
  const output = path.join(dist, "npm");
  const stage = () => stageNpmPackages({
    version: "v1.0.3",
    distDirectory: dist,
    outputDirectory: output,
  });
  for (const target of targets) {
    const entries = [target.binary, ...target.engines].map(file => [file, Buffer.from(file)]);
    const archive = path.join(dist, `mneko-runtime-v1.0.3-${target.goos}-${target.goarch}.tar.gz`);
    if (target === targets[0]) {
      await writeFile(archive, makeMultiFileTarGz(entries));
      await assert.rejects(stage, /Required executable bin\/mneko-node not found/);
    }
    const node = target.goos === "windows" ? "bin/mneko-node.exe" : "bin/mneko-node";
    entries.push([node, Buffer.from(target.id)]);
    await writeFile(archive, makeMultiFileTarGz(entries));
  }
  await stage();
  for (const { id, goos } of targets) {
    const node = goos === "windows" ? "mneko-node.exe" : "mneko-node";
    assert.equal(await readFile(path.join(output, id, "bin", node), "utf8"), id);
  }
});

test("symlinked archives escaping dist fail closed", async (t) => {
  if (process.platform === "win32") {
    return;
  }
  const temporary = await mkdtemp(path.join(os.tmpdir(), "mneko-npm-escape-"));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  const dist = path.join(temporary, "dist");
  const outside = path.join(temporary, "outside.tar.gz");
  await mkdir(dist, { recursive: true });
  await writeFile(outside, makeMultiFileTarGz([["bin/mnekod", Buffer.from("outside")]]));
  for (const target of targets) {
    await symlink(
      outside,
      path.join(dist, `mneko-runtime-v0.1.0-${target.goos}-${target.goarch}.tar.gz`),
    );
  }
  await assert.rejects(
    stageNpmPackages({
      version: "0.1.0",
      distDirectory: dist,
      outputDirectory: path.join(dist, "npm"),
    }),
    /Release archive must be inside/,
  );
});
