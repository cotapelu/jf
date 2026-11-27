import { format } from "node:util";

/**
 * Shared structured logger.
 *
 * Contract:
 * - Every diagnostic channel writes to **stderr**, so machine-readable stdout
 *   (for example `jf --mode json`) is never polluted.
 * - `PI_LOG_LEVEL` selects the minimum severity that is emitted. A level also
 *   enables every more severe level (`PI_LOG_LEVEL=info` shows info, warn,
 *   error and fatal). The default is `warn`, so failures are always visible.
 * - `PI_LOG_LEVEL=off` (or `none`/`silent`) silences the logger completely.
 * - `PI_LOG_FORMAT=json` switches the output to one JSON object per line with
 *   `timestamp`, `level`, `message`, an optional `tag` and an optional `meta`
 *   array; the default is the human readable `[LEVEL] message` format.
 */

export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";

export interface Logger {
  trace: (...args: unknown[]) => void;
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
  fatal: (...args: unknown[]) => void;
}

const SEVERITY: Record<LogLevel, number> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
};

const DEFAULT_LEVEL: LogLevel = "warn";
const SILENT_LEVELS = new Set(["off", "none", "silent", "disabled"]);

/** Resolve the configured minimum severity, or `null` when logging is disabled. */
function configuredLevel(): LogLevel | null {
  const raw = (process.env.PI_LOG_LEVEL ?? "").trim().toLowerCase();
  if (!raw) return DEFAULT_LEVEL;
  if (SILENT_LEVELS.has(raw)) return null;
  return raw in SEVERITY ? (raw as LogLevel) : DEFAULT_LEVEL;
}

function isEnabled(level: LogLevel): boolean {
  const configured = configuredLevel();
  if (!configured) return false;
  return SEVERITY[level] >= SEVERITY[configured];
}

function isJsonFormat(): boolean {
  return (process.env.PI_LOG_FORMAT ?? "").trim().toLowerCase() === "json";
}

function buildJsonEntry(level: LogLevel, tag: string | undefined, args: unknown[]): string {
  const [first, ...rest] = args;
  const message = typeof first === "string" || first === undefined ? first : format(first);
  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    message,
  };
  if (tag) entry.tag = tag;
  if (rest.length > 0) entry.meta = rest;
  return JSON.stringify(entry);
}

function buildPrettyLine(level: LogLevel, tag: string | undefined, args: unknown[]): string {
  const prefix = tag ? `[${tag}] ` : "";
  return `${prefix}[${level.toUpperCase()}] ${format(...args)}\n`;
}

function write(level: LogLevel, tag: string | undefined, args: unknown[]): void {
  if (!isEnabled(level)) return;
  const line = isJsonFormat()
    ? `${buildJsonEntry(level, tag, args)}\n`
    : buildPrettyLine(level, tag, args);
  process.stderr.write(line);
}

/** Create a logger, optionally tagged with the component that emits the message. */
export function createLogger(tag?: string): Logger {
  return {
    trace: (...args: unknown[]) => write("trace", tag, args),
    debug: (...args: unknown[]) => write("debug", tag, args),
    info: (...args: unknown[]) => write("info", tag, args),
    warn: (...args: unknown[]) => write("warn", tag, args),
    error: (...args: unknown[]) => write("error", tag, args),
    fatal: (...args: unknown[]) => write("fatal", tag, args),
  };
}

/** Default, untagged logger instance. */
export const logger = createLogger();
