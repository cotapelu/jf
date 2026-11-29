/**
 * The agent directory of the Pi SDK, mirrored so the CLI does not have to
 * import the SDK (which costs about two seconds) for the commands that only
 * read the session files.
 *
 * The behaviour is pinned against the SDK itself in
 * `src/tests/cli-startup.test.ts`: every configuration must produce the same
 * directory as `getAgentDir()` of the SDK.
 */

import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The environment variable that overrides the agent directory. */
export const AGENT_DIR_ENV = "PI_CODING_AGENT_DIR";

/** The configuration directory of the SDK. */
export const CONFIG_DIR_NAME = ".pi";

/** Expand a leading tilde and a file URL, exactly like the SDK. */
export function expandTildePath(path: string): string {
  if (path === "~") return homedir();
  if (path.startsWith("~/") || path.startsWith("~\\")) {
    return join(homedir(), path.slice(2));
  }
  if (path.startsWith("file://")) return fileURLToPath(path);
  return path;
}

/** The agent directory of the SDK. */
export function agentDir(): string {
  const envDir = process.env[AGENT_DIR_ENV];
  if (envDir) return expandTildePath(envDir);
  return join(homedir(), CONFIG_DIR_NAME, "agent");
}
