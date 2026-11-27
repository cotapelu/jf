import { parseArgs } from "@earendil-works/pi-coding-agent";

export type SessionAction = "list" | "info" | "delete" | "create" | "switch" | "rename" | "tag" | "help";

export interface CliOptions {
  /** Resume the most recent session for the working directory. */
  resume: boolean;
  /** Session identifier or path to resume. */
  session?: string;
  /** Model identifier override. */
  model?: string;
  /** Provider identifier override. */
  provider?: string;
  /** Emit machine-readable JSON events instead of text. */
  json: boolean;
  /** Force non-interactive execution. */
  print: boolean;
}

export type CliCommand =
  | { kind: "help" }
  | { kind: "version" }
  | { kind: "agent"; message?: string; options: CliOptions }
  | { kind: "session"; action: SessionAction; args: string[] }
  | { kind: "error"; message: string };

const SESSION_ACTIONS: readonly SessionAction[] = ["list", "info", "delete", "create", "switch", "rename", "tag", "help"];

const DEFAULT_OPTIONS: CliOptions = {
  resume: false,
  json: false,
  print: false,
};

export function parseCliArgs(argv: string[]): CliCommand {
  const sessionCommand = parseSessionCommand(argv);
  if (sessionCommand) {
    return sessionCommand;
  }
  return parseAgentCommand(argv);
}

function parseSessionCommand(argv: string[]): CliCommand | undefined {
  if (argv[0] !== "session") {
    return undefined;
  }
  const action = argv[1];
  if (!action) {
    return { kind: "session", action: "help", args: [] };
  }
  if (!SESSION_ACTIONS.includes(action as SessionAction)) {
    return {
      kind: "error",
      message: `Unknown session command '${action}'. Supported: ${SESSION_ACTIONS.join(", ")}.`,
    };
  }
  return { kind: "session", action: action as SessionAction, args: argv.slice(2) };
}

function parseAgentCommand(argv: string[]): CliCommand {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (error: unknown) {
    return { kind: "error", message: error instanceof Error ? error.message : String(error) };
  }
  const unknown = [...parsed.unknownFlags.keys()];
  if (unknown.length > 0) {
    return { kind: "error", message: `Unknown option(s): ${unknown.map((flag) => `--${flag}`).join(", ")}.` };
  }
  const errors = parsed.diagnostics.filter((diagnostic) => diagnostic.type === "error");
  if (errors.length > 0) {
    return { kind: "error", message: errors.map((diagnostic) => diagnostic.message).join("; ") };
  }
  if (parsed.help) {
    return { kind: "help" };
  }
  if (parsed.version) {
    return { kind: "version" };
  }
  return toAgentCommand(parsed);
}

function toAgentCommand(parsed: ReturnType<typeof parseArgs>): CliCommand {
  const options: CliOptions = {
    ...DEFAULT_OPTIONS,
    resume: parsed.continue === true,
    session: parsed.session,
    model: parsed.model,
    provider: parsed.provider,
    json: parsed.mode === "json",
    print: parsed.print === true,
  };
  const message = parsed.messages.join(" ").trim();
  if (message.length > 0) {
    return { kind: "agent", message, options };
  }
  if (options.print) {
    return { kind: "error", message: "--print requires a prompt message." };
  }
  return { kind: "agent", options };
}
