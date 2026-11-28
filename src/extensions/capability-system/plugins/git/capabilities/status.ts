#!/usr/bin/env node
/**
 * git.status capability
 */

import { Type } from "typebox";

export const schema = Type.Object({
  // No parameters
}, { additionalProperties: false });

/** The prefix of the branch header in the porcelain output. */
const BRANCH_PREFIX = "## ";

/** The files of the porcelain output, without the branch header. */
function fileLines(stdout: string): string[] {
  return stdout
    .trim()
    .split("\n")
    .filter(Boolean)
    .filter((line) => !line.startsWith(BRANCH_PREFIX));
}

/** The branch of the porcelain output. */
function parseBranch(lines: string[]): string {
  const branchLine = lines.find((line) => line.startsWith(BRANCH_PREFIX));
  return branchLine ? branchLine.slice(BRANCH_PREFIX.length).split("...")[0] : "(unknown)";
}

/** The staged, unstaged and untracked files of the porcelain output. */
function classifyFiles(lines: string[]): { staged: string[]; unstaged: string[]; untracked: string[] } {
  const staged: string[] = [];
  const unstaged: string[] = [];
  const untracked: string[] = [];

  for (const line of lines) {
    const code = line.slice(0, 2);
    const file = line.slice(3);
    if (code === "??") {
      untracked.push(file);
    } else if (code.startsWith(" ")) {
      unstaged.push(`${code} ${file}`);
    } else {
      staged.push(`${code} ${file}`);
    }
  }

  return { staged, unstaged, untracked };
}

/** The human readable summary of the working tree. */
function buildSummary(files: { staged: string[]; unstaged: string[]; untracked: string[] }, branch: string): string {
  return [
    `Branch: ${branch}`,
    `Staged: ${files.staged.length}`,
    files.staged.length > 0 ? `  ${files.staged.join("\n  ")}` : "",
    `Unstaged: ${files.unstaged.length}`,
    files.unstaged.length > 0 ? `  ${files.unstaged.join("\n  ")}` : "",
    `Untracked: ${files.untracked.length}`,
    files.untracked.length > 0 ? `  ${files.untracked.join("\n  ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** The result of a failed git call. */
function failureResult(stderr: string, exitCode?: number) {
  return {
    content: [{ type: "text" as const, text: `❌ git status failed:\n${stderr}` }],
    isError: true,
    details: exitCode === undefined ? { error: stderr } : { error: stderr, exitCode },
  };
}

/** The result of a thrown error. */
function errorResult(message: string) {
  return {
    content: [{ type: "text" as const, text: `❌ Error: ${message}` }],
    isError: true,
    details: { error: message },
  };
}

/** The successful result of the capability. */
function successResult(stdout: string) {
  const lines = stdout.trim().split("\n").filter(Boolean);
  const files = classifyFiles(fileLines(stdout));
  const branch = parseBranch(lines);

  return {
    content: [{ type: "text" as const, text: buildSummary(files, branch) }],
    details: {
      branch,
      staged: files.staged,
      unstaged: files.unstaged,
      untracked: files.untracked,
      totalFiles: fileLines(stdout).length,
    },
    isError: false,
  };
}

export async function execute(_params: Record<string, never> = {}, ctx: any): Promise<any> {
  const cwd = ctx.cwd || process.cwd();

  try {
    const result = await ctx.exec("git", ["status", "--porcelain", "--branch"], { cwd });

    if (result.code !== 0) {
      return failureResult(result.stderr, result.code);
    }

    return successResult(result.stdout);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return errorResult(msg);
  }
}

export default { execute, schema };
