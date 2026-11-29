import { existsSync } from "node:fs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type CliOptions } from "./args.js";
import { agentDir } from "./agent-dir.js";
import { type CliDependencies, type SessionOperations } from "./run.js";
import { findSession, projectSessionRoot } from "./session-store.js";

export function defaultSessionRoot(): string {
  return join(agentDir(), "sessions");
}

/** Session directory of the current working directory (SDK-compatible encoding). */
export function currentProjectSessionRoot(): string {
  return projectSessionRoot(agentDir(), process.cwd());
}

export function readPackageVersion(): string {
  try {
    const packagePath = fileURLToPath(new URL("../../package.json", import.meta.url));
    const content = readFileSync(packagePath, "utf8");
    return (JSON.parse(content) as { version?: string }).version ?? "unknown";
  } catch {
    return "unknown";
  }
}

function resolveSessionFile(session: string, sessionRoot: string): string | undefined {
  if (session.includes("/") || session.endsWith(".jsonl")) {
    return existsSync(session) ? session : undefined;
  }
  return findSession([currentProjectSessionRoot(), sessionRoot], session)?.filePath;
}

export async function runAgent(options: CliOptions, message?: string): Promise<number> {
  // Loaded lazily so `--help`, `--version` and session commands never initialise
  // the SDK or the extensions: the SDK costs about two seconds to import.
  const { createRuntime } = await import("../main.js");
  const { InteractiveMode, runPrintMode } = await import("@earendil-works/pi-coding-agent");
  const sessionRoot = defaultSessionRoot();
  const sessionFile = options.session ? resolveSessionFile(options.session, sessionRoot) : undefined;
  const runtime = await createRuntime({ sessionFile, resume: options.resume });
  if (message && (options.print || !process.stdout.isTTY)) {
    return runPrintMode(runtime, { mode: options.json ? "json" : "text", initialMessage: message });
  }
  await new InteractiveMode(runtime, { initialMessage: message }).run();
  return 0;
}

/**
 * Session mutations are loaded on demand: the SDK session manager is only
 * needed for create/switch/rename/tag, never for list/info/delete.
 */
async function loadSessionOperations(): Promise<SessionOperations> {
  const operations = await import("./session-operations.js");
  return {
    create: operations.createSession,
    rename: operations.renameSession,
    tag: operations.tagSession,
    switch: operations.switchSession,
  };
}

export function createDefaultDependencies(): CliDependencies {
  return {
    write: (text: string) => process.stdout.write(`${text}\n`),
    writeError: (text: string) => process.stderr.write(`${text}\n`),
    version: readPackageVersion(),
    projectSessionRoot: currentProjectSessionRoot(),
    globalSessionRoot: defaultSessionRoot(),
    runAgent,
    sessionOperations: loadSessionOperations,
  };
}
