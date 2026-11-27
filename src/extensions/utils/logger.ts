#!/usr/bin/env node

/**
 * Simple Logger for Extensions
 *
 * Lightweight wrapper around stdout/stderr, no external logging dependency.
 *
 * Channel contract:
 * - `log` writes to stdout and is reserved for intentional user-facing output.
 * - `info`, `debug`, `warn`, `error` and `stderr` write to stderr, so machine-readable
 *   stdout (for example `jf --mode json`) is never polluted by diagnostics.
 */

import { format } from "node:util";

interface Logger {
  log: (...args: any[]) => void;
  error: (...args: any[]) => void;
  warn: (...args: any[]) => void;
  info: (...args: any[]) => void;
  debug: (...args: any[]) => void;
  /** Informational output that must not pollute stdout (e.g. machine-readable streams). */
  stderr: (...args: any[]) => void;
}

function render(prefix: string, args: any[]): string {
  return `${prefix}${format(...args)}\n`;
}

/**
 * Create a logger instance.
 * Can prefix messages with a tag for easier filtering.
 */
export function createLogger(tag?: string): Logger {
  const prefix = tag ? `[${tag}] ` : "";
  const writeOut = (...args: any[]) => process.stdout.write(render(prefix, args));
  const writeErr = (...args: any[]) => process.stderr.write(render(prefix, args));
  return {
    log: writeOut,
    error: writeErr,
    warn: writeErr,
    info: writeErr,
    debug: writeErr,
    stderr: writeErr,
  };
}

// Default logger without prefix
export const logger = createLogger();
