import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  publishNpmPackages,
  shouldUseProvenance,
} from "../../../scripts/publish-npm-packages.mjs";
import { targets } from "../lib/targets.js";

test("public release repo enables provenance by default and fixes initial prerelease latest dist-tag", async (t) => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "mneko-publish-test-"));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  const packages = targets.map((target) => ({
    kind: "platform",
    id: target.id,
    name: "@mnemon-dev/mneko",
    version: `0.1.0-alpha.2-${target.id}`,
    tag: `next-${target.id}`,
    directory: path.join(temporary, target.id),
  }));
  packages.push({
    kind: "cli",
    name: "@mnemon-dev/mneko",
    version: "0.1.0-alpha.2",
    tag: "next",
    directory: path.join(temporary, "cli"),
  });
  await mkdir(temporary, { recursive: true });
  const manifestPath = path.join(temporary, "packages.json");
  await writeFile(
    manifestPath,
    JSON.stringify({ schemaVersion: 1, version: "0.1.0-alpha.2", packages }),
    "utf8",
  );

  assert.equal(shouldUseProvenance({}), true);
  assert.equal(shouldUseProvenance({ GITHUB_REPOSITORY_VISIBILITY: "public" }), true);
  assert.equal(shouldUseProvenance({ GITHUB_REPOSITORY_VISIBILITY: "private" }), false);

  const calls = [];
  const output = [];
  const run = (_command, args) => {
    calls.push(args);
    if (args[0] === "view") {
      if (args[1] === "@mnemon-dev/mneko@latest") {
        // Simulate npmjs assigning `latest` to the first platform tarball on brand-new package creation.
        return { status: 0, stdout: JSON.stringify("0.1.0-alpha.2-darwin-x64"), stderr: "" };
      }
      const version = args[1].slice(args[1].lastIndexOf("@") + 1);
      return version.endsWith("darwin-x64")
        ? { status: 0, stdout: JSON.stringify(version), stderr: "" }
        : { status: 1, stdout: "", stderr: "npm error code E404" };
    }
    return { status: 0 };
  };

  await publishNpmPackages(manifestPath, {
    run,
    stdout: { write: (value) => output.push(value) },
  });

  const publishCalls = calls.filter((args) => args[0] === "publish");
  assert.equal(publishCalls.length, 6);
  assert.equal(publishCalls.at(-1)[1], packages.at(-1).directory);
  for (const call of publishCalls) {
    assert.ok(call.includes("--provenance"), "public mneko-release repo must pass --provenance");
  }

  const distTagCalls = calls.filter((args) => args[0] === "dist-tag");
  assert.deepEqual(distTagCalls, [
    ["dist-tag", "add", "@mnemon-dev/mneko@0.1.0-alpha.2", "latest"],
  ]);
  assert.match(output.join(""), /0\.1\.0-alpha\.2-darwin-x64; skipping/);
});

test("prerelease does not overwrite an existing stable latest dist-tag", async (t) => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "mneko-publish-stable-test-"));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  const packages = targets.map((target) => ({
    kind: "platform",
    id: target.id,
    name: "@mnemon-dev/mneko",
    version: `0.2.0-alpha.1-${target.id}`,
    tag: `next-${target.id}`,
    directory: path.join(temporary, target.id),
  }));
  packages.push({
    kind: "cli",
    name: "@mnemon-dev/mneko",
    version: "0.2.0-alpha.1",
    tag: "next",
    directory: path.join(temporary, "cli"),
  });
  await mkdir(temporary, { recursive: true });
  const manifestPath = path.join(temporary, "packages.json");
  await writeFile(
    manifestPath,
    JSON.stringify({ schemaVersion: 1, version: "0.2.0-alpha.1", packages }),
    "utf8",
  );

  const calls = [];
  const run = (_command, args) => {
    calls.push(args);
    if (args[0] === "view") {
      if (args[1] === "@mnemon-dev/mneko@latest") {
        return { status: 0, stdout: JSON.stringify("0.1.0"), stderr: "" };
      }
      return { status: 1, stdout: "", stderr: "npm error code E404" };
    }
    return { status: 0 };
  };

  await publishNpmPackages(manifestPath, {
    run,
    stdout: { write: () => {} },
  });

  const distTagCalls = calls.filter((args) => args[0] === "dist-tag");
  assert.equal(distTagCalls.length, 0);
});

test("publish rejects a manifest whose CLI package is not last", async (t) => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "mneko-publish-order-"));
  t.after(() => rm(temporary, { recursive: true, force: true }));
  const manifestPath = path.join(temporary, "packages.json");
  await writeFile(
    manifestPath,
    JSON.stringify({ schemaVersion: 1, packages: [{ kind: "cli" }, { kind: "platform" }] }),
    "utf8",
  );
  await assert.rejects(publishNpmPackages(manifestPath), /Invalid or unordered/);
});
