import { type CliOptions, type SessionAction, parseCliArgs } from "./args.js";
import { renderHelp, renderSessionHelp } from "./help.js";
import { deleteSession, findSession, listSessions } from "./session-store.js";

export interface CliDependencies {
  write(text: string): void;
  writeError(text: string): void;
  version: string;
  /** Session directory of the current working directory. */
  projectSessionRoot: string;
  /** Root directory holding every project's sessions. */
  globalSessionRoot: string;
  runAgent(options: CliOptions, message?: string): Promise<number>;
}

export async function runCli(argv: string[], deps: CliDependencies): Promise<number> {
  const command = parseCliArgs(argv);
  switch (command.kind) {
    case "help":
      deps.write(renderHelp());
      return 0;
    case "version":
      deps.write(deps.version);
      return 0;
    case "error":
      return reportError(command.message, deps);
    case "session":
      return runSessionCommand(command.action, command.args, deps);
    case "agent":
      return deps.runAgent(command.options, command.message);
  }
}

function reportError(message: string, deps: CliDependencies): number {
  deps.writeError(`❌ ${message}`);
  deps.writeError("Run 'jf --help' to see the supported commands.");
  return 1;
}

function runSessionCommand(action: SessionAction, args: string[], deps: CliDependencies): number {
  switch (action) {
    case "help":
      deps.write(renderSessionHelp());
      return 0;
    case "list":
      return listSessionsCommand(args, deps);
    case "info":
      return sessionInfoCommand(args, deps);
    case "delete":
      return sessionDeleteCommand(args, deps);
  }
}

function listSessionsCommand(args: string[], deps: CliDependencies): number {
  const all = args.includes("--all");
  const roots = all ? [deps.globalSessionRoot] : [deps.projectSessionRoot];
  const sessions = listSessions(roots);
  const scope = all ? deps.globalSessionRoot : deps.projectSessionRoot;
  if (sessions.length === 0) {
    deps.write(`No sessions found in ${scope}`);
    return 0;
  }
  deps.write(`Sessions in ${scope}:`);
  for (const session of sessions) {
    const name = session.name ? ` ${session.name}` : "";
    deps.write(`  ${session.id}${name}  ${session.timestamp}  ${session.cwd}`);
  }
  return 0;
}

function sessionInfoCommand(args: string[], deps: CliDependencies): number {
  const id = args[0];
  if (!id) {
    return reportError("'jf session info' requires a session id.", deps);
  }
  const session = findSession([deps.projectSessionRoot, deps.globalSessionRoot], id);
  if (!session) {
    return reportError(`No session matching '${id}'.`, deps);
  }
  deps.write(`id:       ${session.id}`);
  if (session.name) {
    deps.write(`name:     ${session.name}`);
  }
  deps.write(`created:  ${session.timestamp}`);
  deps.write(`cwd:      ${session.cwd}`);
  deps.write(`file:     ${session.filePath}`);
  return 0;
}

function sessionDeleteCommand(args: string[], deps: CliDependencies): number {
  const id = args.find((argument) => argument !== "--yes");
  if (!id) {
    return reportError("'jf session delete' requires a session id.", deps);
  }
  if (!args.includes("--yes")) {
    return reportError("Deleting a session is irreversible; re-run with --yes to confirm.", deps);
  }
  if (!deleteSession([deps.projectSessionRoot, deps.globalSessionRoot], id)) {
    return reportError(`No session matching '${id}'.`, deps);
  }
  deps.write(`Deleted session ${id}`);
  return 0;
}
