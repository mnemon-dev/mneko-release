#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { targets } from "../npm/cli/lib/targets.js";

export function shouldUseProvenance(env = process.env) {
  if (env.NPM_PROVENANCE === "false") {
    return false;
  }
  if (env.NPM_PROVENANCE === "true") {
    return true;
  }
  return String(env.GITHUB_REPOSITORY_VISIBILITY ?? "").toLowerCase() !== "private";
}

export async function publishNpmPackages(
  manifestPath,
  { run = spawnSync, stdout = process.stdout, provenance = shouldUseProvenance() } = {},
) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  validateManifest(manifest);
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  for (const artifact of manifest.packages) {
    if (packageVersionExists(run, npm, artifact.name, artifact.version)) {
      stdout.write(`Already published ${artifact.name}@${artifact.version}; skipping.\n`);
    } else {
      const publishArgs = [
        "publish",
        artifact.directory,
        "--access",
        "public",
        "--tag",
        artifact.tag,
      ];
      if (provenance) {
        publishArgs.push("--provenance");
      }
      const published = run(npm, publishArgs, { stdio: "inherit" });
      if (published.status !== 0) {
        const diagnostic = published.error?.message ?? `status ${published.status ?? "unknown"}`;
        throw new Error(
          `npm publish failed for ${artifact.name}@${artifact.version}: ${diagnostic}`,
        );
      }
    }

    if (artifact.kind === "cli" && artifact.tag !== "latest") {
      ensureLatestPointsToCli(run, npm, artifact, stdout);
    }
  }
}

function ensureLatestPointsToCli(run, npm, cliArtifact, stdout) {
  const inspected = run(npm, ["view", `${cliArtifact.name}@latest`, "version", "--json"], {
    encoding: "utf8",
  });
  let currentLatest = null;
  if (inspected.status === 0 && inspected.stdout.trim() !== "") {
    currentLatest = JSON.parse(inspected.stdout);
  }
  const latestIsPlatformTarball =
    typeof currentLatest === "string" &&
    targets.some((target) => currentLatest.endsWith(`-${target.id}`));
  if (currentLatest === null || latestIsPlatformTarball) {
    const tagged = run(
      npm,
      ["dist-tag", "add", `${cliArtifact.name}@${cliArtifact.version}`, "latest"],
      { stdio: "inherit" },
    );
    if (tagged.status !== 0) {
      const diagnostic = tagged.error?.message ?? `status ${tagged.status ?? "unknown"}`;
      throw new Error(
        `npm dist-tag add latest failed for ${cliArtifact.name}@${cliArtifact.version}: ${diagnostic}`,
      );
    }
    stdout.write(`Assigned dist-tag latest -> ${cliArtifact.name}@${cliArtifact.version}.\n`);
  }
}

function validateManifest(manifest) {
  const packages = Array.isArray(manifest?.packages) ? manifest.packages : [];
  const cli = packages.filter((artifact) => artifact.kind === "cli");
  const platforms = packages.filter((artifact) => artifact.kind === "platform");
  const platformIds = new Set(platforms.map((artifact) => artifact.id));
  if (
    manifest?.schemaVersion !== 1 ||
    packages.length !== targets.length + 1 ||
    cli.length !== 1 ||
    platforms.length !== targets.length ||
    packages.at(-1)?.kind !== "cli" ||
    targets.some((target) => !platformIds.has(target.id))
  ) {
    throw new Error("Invalid or unordered npm package manifest");
  }
}

function packageVersionExists(run, npm, name, version) {
  const inspected = run(npm, ["view", `${name}@${version}`, "version", "--json"], {
    encoding: "utf8",
  });
  if (inspected.status === 0) {
    return JSON.parse(inspected.stdout) === version;
  }
  const diagnostic = `${inspected.stdout}\n${inspected.stderr}\n${inspected.error?.message ?? ""}`;
  if (/\bE404\b|code E404/i.test(diagnostic)) {
    return false;
  }
  throw new Error(`Could not inspect ${name}@${version}: ${diagnostic.trim()}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
  const defaultManifest = path.resolve(scriptDirectory, "..", "dist", "npm", "packages.json");
  try {
    await publishNpmPackages(path.resolve(process.argv[2] ?? defaultManifest));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
