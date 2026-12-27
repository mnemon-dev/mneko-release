#!/usr/bin/env node

import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { selectTarget, targets } from "../npm/cli/lib/targets.js";
import { runtimeFiles } from "./build-npm-packages.mjs";

export async function verifyNpmPackages(manifestPath) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  validateManifest(manifest);
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const targetById = new Map(targets.map((target) => [target.id, target]));

  for (const artifact of manifest.packages) {
    const packed = spawnSync(npm, ["pack", artifact.directory, "--dry-run", "--json"], {
      encoding: "utf8",
      windowsHide: true,
    });
    if (packed.status !== 0) {
      throw new Error(`npm pack failed for ${artifact.version}: ${packed.stderr.trim()}`);
    }
    const report = JSON.parse(packed.stdout);
    const files = new Set(report[0]?.files?.map((entry) => entry.path));
    const required =
      artifact.kind === "cli"
        ? [
            "bin/mneko.js",
            "bin/mnekod.js",
            "bin/mnekoctl.js",
            "targets.json",
            "README.md",
            "NOTICE.md",
            "package.json",
          ]
        : [
            ...runtimeFiles(targetById.get(artifact.id), manifest.version),
            "README.md",
            "NOTICE.md",
            "package.json",
          ];
    for (const file of required) {
      if (!files.has(file)) {
        throw new Error(`npm package ${artifact.version} is missing required file ${file}`);
      }
    }
  }
  await verifyHostLauncher(manifest);
}

function validateManifest(manifest) {
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.packages)) {
    throw new Error("Invalid npm package manifest");
  }
  const cli = manifest.packages.filter((artifact) => artifact.kind === "cli");
  const platforms = manifest.packages.filter((artifact) => artifact.kind === "platform");
  if (cli.length !== 1 || platforms.length !== 6 || manifest.packages.at(-1)?.kind !== "cli") {
    throw new Error("npm package manifest is incomplete or out of publish order");
  }
}

async function verifyHostLauncher(manifest) {
  const target = selectTarget(process.platform, process.arch);
  const cli = manifest.packages.find((artifact) => artifact.kind === "cli");
  const platform = manifest.packages.find(
    (artifact) => artifact.kind === "platform" && artifact.id === target.id,
  );
  if (!platform) {
    throw new Error(`npm package manifest has no host target ${target.id}`);
  }
  const temporary = await mkdtemp(path.join(os.tmpdir(), "mneko-npm-verify-"));
  try {
    const packageRoot = path.join(temporary, "mneko");
    const homeRoot = path.join(temporary, "home");
    await mkdir(homeRoot, { recursive: true });
    await cp(cli.directory, packageRoot, { recursive: true });
    const aliasRoot = path.join(packageRoot, "node_modules", ...target.alias.split("/"));
    await mkdir(path.dirname(aliasRoot), { recursive: true });
    await cp(platform.directory, aliasRoot, { recursive: true });

    const env = { ...process.env, HOME: homeRoot, USERPROFILE: homeRoot };
    for (const script of ["mneko.js", "mnekoctl.js"]) {
      const launched = spawnSync(
        process.execPath,
        [path.join(packageRoot, "bin", script), "--help"],
        { encoding: "utf8", env, windowsHide: true },
      );
      if (launched.status !== 0 || `${launched.stdout}${launched.stderr}`.trim() === "") {
        throw new Error(
          `host launcher ${script} failed: status=${launched.status} stdout=${JSON.stringify(launched.stdout)} ` +
            `stderr=${JSON.stringify(launched.stderr)}`,
        );
      }
    }
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
  const defaultManifest = path.resolve(scriptDirectory, "..", "dist", "npm", "packages.json");
  try {
    await verifyNpmPackages(path.resolve(process.argv[2] ?? defaultManifest));
    process.stdout.write("Verified npm package contents and multicall native launchers.\n");
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
