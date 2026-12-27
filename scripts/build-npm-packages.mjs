#!/usr/bin/env node

import { chmod, copyFile, cp, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

import { targets } from "../npm/cli/lib/targets.js";

const packageName = "@mnemon-dev/mneko";
const productLabel = "Mneko";
const repoUrl = "git+https://github.com/mnemon-dev/mneko-release.git";
const homepageUrl = "https://github.com/mnemon-dev/mneko-release";
const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const defaultRepositoryRoot = path.resolve(scriptDirectory, "..");

export async function stageNpmPackages({
  version,
  distDirectory,
  outputDirectory,
  repositoryRoot = defaultRepositoryRoot,
}) {
  const normalizedVersion = normalizeVersion(version);
  const distRoot = await realpath(path.resolve(distDirectory));
  const requestedOutput = path.resolve(outputDirectory);
  const outputRoot = path.join(
    await realpath(path.dirname(requestedOutput)),
    path.basename(requestedOutput),
  );
  requireChildPath(distRoot, outputRoot, "npm output directory");

  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });

  const staged = [];
  for (const target of targets) {
    const requiredMembers = runtimeFiles(target, normalizedVersion);
    const memberMap = await loadTargetRuntimeMembers(
      distRoot,
      normalizedVersion,
      target,
      requiredMembers,
    );
    const platformVersion = `${normalizedVersion}-${target.id}`;
    const directory = path.join(outputRoot, target.id);
    for (const relPath of requiredMembers) {
      const destinationPath = path.join(directory, relPath);
      await mkdir(path.dirname(destinationPath), { recursive: true });
      await writeFile(destinationPath, memberMap.get(relPath));
      if (target.platform !== "win32") {
        await chmod(destinationPath, 0o755);
      }
    }
    await copyNotices(repositoryRoot, directory);
    await writeJSON(path.join(directory, "package.json"), platformPackage(target, platformVersion));
    await writeFile(
      path.join(directory, "README.md"),
      platformReadme(target, platformVersion),
      "utf8",
    );
    staged.push({
      kind: "platform",
      id: target.id,
      alias: target.alias,
      name: packageName,
      version: platformVersion,
      tag: platformTag(normalizedVersion, target.id),
      directory,
    });
  }

  const cliDirectory = path.join(outputRoot, "cli");
  await copyCliSource(repositoryRoot, cliDirectory);
  const cliPackagePath = path.join(cliDirectory, "package.json");
  const cliPackage = JSON.parse(await readFile(cliPackagePath, "utf8"));
  delete cliPackage.private;
  cliPackage.version = normalizedVersion;
  cliPackage.optionalDependencies = Object.fromEntries(
    targets.map((target) => [
      target.alias,
      `npm:${packageName}@${normalizedVersion}-${target.id}`,
    ]),
  );
  await writeJSON(cliPackagePath, cliPackage);
  await copyNotices(repositoryRoot, cliDirectory);
  staged.push({
    kind: "cli",
    name: packageName,
    version: normalizedVersion,
    tag: releaseTag(normalizedVersion),
    directory: cliDirectory,
  });

  const manifest = { schemaVersion: 1, version: normalizedVersion, packages: staged };
  await writeJSON(path.join(outputRoot, "packages.json"), manifest);
  return manifest;
}

export function normalizeVersion(version) {
  const normalized = String(version ?? "").replace(/^v/, "");
  const semanticVersion =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
  if (!semanticVersion.test(normalized)) {
    throw new Error(`Invalid npm release version: ${version}`);
  }
  return normalized;
}

export function releaseTag(version) {
  return version.includes("-") ? "next" : "latest";
}

export function runtimeFiles(target, version) {
  const files = [target.binary, ...target.engines];
  const [major, minor, patch] = normalizeVersion(version).split("-")[0].split(".").map(Number);
  if (major > 1 || (major === 1 && (minor > 0 || patch >= 3))) {
    files.push(target.platform === "win32" ? "bin/mneko-node.exe" : "bin/mneko-node");
  }
  return files;
}

function platformTag(version, id) {
  const channel = releaseTag(version);
  return channel === "latest" ? id : `${channel}-${id}`;
}

async function loadTargetRuntimeMembers(distRoot, normalizedVersion, target, requiredMembers) {
  const archiveCandidates = [
    `mneko-runtime-v${normalizedVersion}-${target.goos}-${target.goarch}.tar.gz`,
    `mneko-runtime-${normalizedVersion}-${target.goos}-${target.goarch}.tar.gz`,
  ];
  for (const archiveName of archiveCandidates) {
    const archiveCandidate = path.join(distRoot, archiveName);
    const archivePath = await tryResolveChildFile(distRoot, archiveCandidate, "Release archive");
    if (archivePath) {
      const rawArchive = await readFile(archivePath);
      return extractTarGzMembers(rawArchive, requiredMembers, archiveName);
    }
  }

  throw new Error(
    `Missing Mneko runtime archive for ${target.goos}/${target.goarch}: expected ${archiveCandidates[0]} in ${distRoot}`,
  );
}

async function tryResolveChildFile(distRoot, candidate, label) {
  let resolved;
  try {
    resolved = await realpath(candidate);
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
  requireChildPath(distRoot, resolved, label);
  return resolved;
}

export function extractTarGzMembers(gzipBuffer, requiredNames, archiveLabel = "tar.gz") {
  const wanted = new Set(requiredNames);
  const found = new Map();
  const tar = gunzipSync(gzipBuffer);
  let offset = 0;

  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      break;
    }
    const name = readNullTerminatedUtf8(header.subarray(0, 100));
    const prefix = readNullTerminatedUtf8(header.subarray(345, 500));
    const fullName = (prefix ? `${prefix}/${name}` : name).replace(/^\.\//, "");
    const sizeText = readNullTerminatedUtf8(header.subarray(124, 136)).trim();
    const size = sizeText === "" ? 0 : Number.parseInt(sizeText, 8);
    if (!Number.isSafeInteger(size) || size < 0) {
      throw new Error(`Invalid tar size header in ${archiveLabel} for ${fullName}`);
    }
    const typeFlag = header[156];
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    if (dataEnd > tar.length) {
      throw new Error(`Truncated tar entry ${fullName} in ${archiveLabel}`);
    }
    if ((typeFlag === 0 || typeFlag === 0x30) && wanted.has(fullName)) {
      if (size === 0) {
        throw new Error(`Extracted empty ${fullName} from ${archiveLabel}`);
      }
      found.set(fullName, Buffer.from(tar.subarray(dataStart, dataEnd)));
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }

  for (const req of requiredNames) {
    if (!found.has(req)) {
      throw new Error(`Required executable ${req} not found in ${archiveLabel}`);
    }
  }
  return found;
}

function readNullTerminatedUtf8(slice) {
  const zero = slice.indexOf(0);
  return (zero >= 0 ? slice.subarray(0, zero) : slice).toString("utf8");
}

async function copyNotices(repositoryRoot, directory) {
  await copyFile(
    path.join(repositoryRoot, "npm", "cli", "NOTICE.md"),
    path.join(directory, "NOTICE.md"),
  );
}

function requireChildPath(root, candidate, label) {
  const relative = path.relative(root, candidate);
  if (relative === "" || relative === ".." || relative.startsWith(`..${path.sep}`)) {
    throw new Error(`${label} must be inside ${root}`);
  }
}

function platformPackage(target, version) {
  return {
    name: packageName,
    version,
    description: `${productLabel} native runtime and bundled database engines for ${target.platform}/${target.arch}`,
    os: [target.platform],
    cpu: [target.arch],
    files: ["bin", "README.md", "NOTICE.md"],
    repository: {
      type: "git",
      url: repoUrl,
    },
    homepage: homepageUrl,
    license: "UNLICENSED",
    publishConfig: { access: "public" },
  };
}

function platformReadme(target, version) {
  return (
    `# ${productLabel} ${target.id}\n\n` +
    `Native ${target.platform}/${target.arch} runtime artifact for ` +
    `\`${packageName}@${version}\`. Install \`${packageName}\` instead of this ` +
    `platform artifact directly.\n`
  );
}

async function copyCliSource(repositoryRoot, destination) {
  const source = path.join(repositoryRoot, "npm", "cli");
  await mkdir(destination, { recursive: true });
  for (const entry of ["bin", "lib"]) {
    await cp(path.join(source, entry), path.join(destination, entry), { recursive: true });
  }
  for (const entry of ["package.json", "targets.json", "README.md", "NOTICE.md"]) {
    await copyFile(path.join(source, entry), path.join(destination, entry));
  }
}

async function writeJSON(file, value) {
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function parseArguments(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!["--version", "--dist", "--output"].includes(flag) || value === undefined) {
      throw new Error("Usage: build-npm-packages --version <version> --dist <dir> --output <dir>");
    }
    values[flag.slice(2)] = value;
  }
  if (!values.version || !values.dist || !values.output) {
    throw new Error("Usage: build-npm-packages --version <version> --dist <dir> --output <dir>");
  }
  return values;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const args = parseArguments(process.argv.slice(2));
    const manifest = await stageNpmPackages({
      version: args.version,
      distDirectory: args.dist,
      outputDirectory: args.output,
    });
    process.stdout.write(
      `Staged ${manifest.packages.length} npm artifacts for ${manifest.version}.\n`,
    );
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
