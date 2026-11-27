#!/usr/bin/env node

/**
 * Logger for extensions.
 *
 * Thin wrapper around the shared structured logger (`src/logger.ts`).
 *
 * Channel contract:
 * - `log` writes to stdout and is reserved for intentional user-facing output.
 * - `info`, `debug`, `warn`, `error` and `fatal` write to stderr through the
 *   shared logger, so machine-readable stdout (for example `jf --mode json`)
 *   is never polluted by diagnostics.
 * - `stderr` writes an unlevelled informational line to stderr.
 */

import { format } from "node:util";
import { createLogger as createCoreLogger, type Logger as CoreLogger } from "../../logger.js";

export interface Logger extends CoreLogger {
  log: (...args: unknown[]) => void;
  /** Informational output that must not pollute stdout (e.g. machine-readable streams). */
  stderr: (...args: unknown[]) => void;
}

/**
 * Create a logger instance.
 * Can prefix messages with a tag for easier filtering.
 */
export function createLogger(tag?: string): Logger {
  const core = createCoreLogger(tag);
  const prefix = tag ? `[${tag}] ` : "";
  return {
    ...core,
    log: (...args: unknown[]) => process.stdout.write(`${prefix}${format(...args)}\n`),
    stderr: (...args: unknown[]) => process.stderr.write(`${prefix}${format(...args)}\n`),
  };
}

// Default logger without prefix
export const logger = createLogger();
