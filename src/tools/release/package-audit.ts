import { execFileSync } from "node:child_process";

export interface PackageAuditResult {
  entryCount: number;
  forbiddenFiles: string[];
  tooLarge: boolean;
}

/** Paths that must never reach the published tarball. */
export const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /^src\//,
  /^tests\//,
  /^coverage\//,
  /^docs\//,
  /^scripts\//,
  /__tests__\//,
  /\.test\./,
  /(^|\/)evo-test-/,
  /(^|\/)dep-tree-/,
  /^\.tmp\//,
  /^\.husky\//,
  /^\.piclaw\//,
];

/** Upper bound of published files; the runtime artifact is far below this. */
export const MAX_PACKAGE_ENTRIES = 700;

export function auditPackageFiles(files: string[]): PackageAuditResult {
  const forbiddenFiles = files.filter((file) => FORBIDDEN_PATTERNS.some((pattern) => pattern.test(file)));
  return {
    entryCount: files.length,
    forbiddenFiles,
    tooLarge: files.length > MAX_PACKAGE_ENTRIES,
  };
}

interface PackEntry {
  files?: Array<{ path: string }>;
}

export function readPackedFiles(cwd: string = process.cwd()): string[] {
  const output = execFileSync("npm", ["pack", "--dry-run", "--json"], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const parsed = JSON.parse(output) as PackEntry[];
  return (parsed[0]?.files ?? []).map((file) => file.path);
}

export async function main(): Promise<number> {
  const files = readPackedFiles();
  const result = auditPackageFiles(files);
  if (result.forbiddenFiles.length > 0) {
    process.stderr.write(`❌ ${result.forbiddenFiles.length} forbidden file(s) in the package:\n`);
    for (const file of result.forbiddenFiles.slice(0, 20)) {
      process.stderr.write(`   ${file}\n`);
    }
    return 1;
  }
  if (result.tooLarge) {
    process.stderr.write(`❌ Package contains ${result.entryCount} files (limit ${MAX_PACKAGE_ENTRIES})\n`);
    return 1;
  }
  process.stdout.write(`✓ Package audit passed (${result.entryCount} files)\n`);
  return 0;
}
