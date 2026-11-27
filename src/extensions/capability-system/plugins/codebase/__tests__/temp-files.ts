import { mkdir, writeFile } from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TEMP_ROOT = path.join(__dirname, "temp");

/**
 * Unique suffix for a temp file.
 *
 * `Date.now()` alone is not unique enough: two test files (or two tests in the
 * same millisecond) can pick the same name, and one test then reads or
 * deletes the file of another test — which showed up as random parse errors
 * and "file not found" failures under load.
 */
function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface TempFileOptions {
  /** File extension, defaults to `ts`. */
  ext?: string;
  /** Optional sub directory below the shared temp root. */
  subdir?: string;
}

/** Write a uniquely named temporary source file and return its absolute path. */
export async function writeTempFile(
  prefix: string,
  content: string,
  options: TempFileOptions = {},
): Promise<string> {
  const ext = options.ext ?? "ts";
  const baseDir = options.subdir ? path.join(TEMP_ROOT, options.subdir) : TEMP_ROOT;
  await mkdir(baseDir, { recursive: true });
  const file = path.join(baseDir, `${prefix}-${uniqueSuffix()}.${ext}`);
  await writeFile(file, content, "utf-8");
  return file;
}

/** Absolute path of the shared temp root (useful for cleanup assertions). */
export function tempRoot(): string {
  return TEMP_ROOT;
}
