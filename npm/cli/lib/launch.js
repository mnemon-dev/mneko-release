import { existsSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { runChild, settle } from "./child.js";
import { selectTarget } from "./targets.js";
import { updateNpmInstall } from "./update.js";

const require = createRequire(import.meta.url);
const validRoles = new Set(["mneko", "mnekod", "mnekoctl"]);

export async function launchMneko(role) {
  try {
    if (!validRoles.has(role)) {
      throw new Error(`Invalid Mneko launcher role: ${role}`);
    }
    const packageRoot = realpathSync(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
    const args = process.argv.slice(2);
    if (
      role === "mneko" &&
      args[0] === "update" &&
      (args.length === 1 || (args.length === 2 && args[1] === "--next"))
    ) {
      const channel = args[1] === "--next" ? "next" : "latest";
      settle(await updateNpmInstall({ packageRoot, channel }));
      return;
    }

    const target = selectTarget(process.platform, process.arch);
    let platformRoot;
    try {
      platformRoot = path.dirname(require.resolve(`${target.alias}/package.json`));
    } catch {
      throw new Error(
        `Missing optional dependency ${target.alias}. Reinstall Mneko with: ` +
          "npm install --global --include=optional @mnemon-dev/mneko@latest",
      );
    }

    const binary = path.join(platformRoot, target.binary);
    if (!existsSync(binary)) {
      throw new Error(
        `Mneko native binary is missing for ${target.id}. Reinstall with: ` +
          "npm install --global --include=optional @mnemon-dev/mneko@latest",
      );
    }
    settle(await runChild(binary, args, { argv0: role }));
  } catch (error) {
    process.stderr.write(`${role}: ${error.message}\n`);
    process.exitCode = 1;
  }
}
