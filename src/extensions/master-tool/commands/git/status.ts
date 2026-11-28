#!/usr/bin/env node

/**
 * Git Status Command
 *
 * Shows git status in structured format.
 * Category: git
 */

import { Type } from "typebox";
import { Text } from "@earendil-works/pi-tui";

export const metadata = {
  name: "git.status",
  category: "git",
  description: "Show git working tree status (staged, unstaged, untracked files)",
  longDescription: `
Shows the current git status with branch information and file changes.
The output is parsed and structured for easy consumption by AI agents.

This command is equivalent to 'git status --porcelain --branch' but formats the output.
  `.trim(),
  examples: [
    "master_tool({ command: 'git.status', args: {} })",
    "master_tool({ command: 'git.status', args: { porcelain: true } })"
  ],
  tags: ["git", "vcs", "read-only"],
  permissions: ["exec:git"]
};

export const schema = Type.Object({
  porcelain: Type.Optional(Type.Boolean({ description: "Use porcelain format (default: true)" }))
}, { additionalProperties: false });

interface GitStatusResult {
  branch: string;
  staged: string[];
  unstaged: string[];
  untracked: string[];
  totalFiles: number;
}

function parseBranch(lines: string[]): string {
  const branchLine = lines.find((l: string) => l.startsWith('## '));
  if (!branchLine) return '(unknown)';
  return branchLine.slice(3).split('...')[0].trim();
}

function processEntries(lines: string[]): { staged: string[]; unstaged: string[]; untracked: string[] } {
  const staged: string[] = [];
  const unstaged: string[] = [];
  const untracked: string[] = [];
  for (const line of lines) {
    if (line.startsWith('##')) continue;
    const code = line.slice(0, 2);
    const file = line.slice(3);
    if (code === '??') {
      untracked.push(file);
    } else if (code.startsWith(' ')) {
      unstaged.push(`${code} ${file}`);
    } else {
      staged.push(`${code} ${file}`);
    }
  }
  return { staged, unstaged, untracked };
}

/** Run git status through the tool context. */
async function runGitStatus(
  cwd: string,
  signal: AbortSignal | undefined,
  ctx: any
): Promise<{ code: number; stdout: string; stderr: string }> {
  return await ctx?.exec?.('git', ['status', '--porcelain', '--branch'], { cwd, signal })
    ?? { code: 0, stdout: "", stderr: "" };
}

/** The structured data of a working tree. */
function buildStatusData(lines: string[]): GitStatusResult {
  const branch = parseBranch(lines);
  const { staged, unstaged, untracked } = processEntries(lines);
  return {
    branch,
    staged,
    unstaged,
    untracked,
    totalFiles: staged.length + unstaged.length + untracked.length
  };
}

/** The human readable output of a working tree. */
function buildOutput(data: GitStatusResult): string {
  return [
    `Branch: ${data.branch}`,
    `Staged: ${data.staged.length}`,
    ...(data.staged.length > 0 ? data.staged.map(f => `  ${f}`) : []),
    `Unstaged: ${data.unstaged.length}`,
    ...(data.unstaged.length > 0 ? data.unstaged.map(f => `  ${f}`) : []),
    `Untracked: ${data.untracked.length}`,
    ...(data.untracked.length > 0 ? data.untracked.map(f => `  ${f}`) : [])
  ].filter(Boolean).join('\n');
}

/** The result of a successful git call. */
function successResult(data: GitStatusResult) {
  return {
    code: 0,
    stdout: buildOutput(data),
    stderr: "",
    data
  };
}

/** The result of a failed git call. */
function failedResult(result: { code: number; stdout: string; stderr: string }) {
  return {
    code: result.code,
    stdout: result.stdout,
    stderr: result.stderr,
    data: undefined
  };
}

/** The result of a thrown error. */
function errorResult(message: string) {
  return {
    code: 1,
    stdout: "",
    stderr: `git status error: ${message}`,
    data: undefined
  };
}

export async function execute(
  args: { porcelain?: boolean },
  cwd: string,
  signal?: AbortSignal,
  ctx?: any
): Promise<{ code: number; stdout: string; stderr: string; data?: GitStatusResult }> {
  try {
    // Use ctx.exec for proper signal handling and cwd
    const result = await runGitStatus(cwd, signal, ctx);

    if (result.code !== 0) {
      return failedResult(result);
    }

    const lines = result.stdout.trim().split('\n').filter(Boolean);
    return successResult(buildStatusData(lines));

  } catch (error: any) {
    return errorResult(error.message);
  }
}

/** The maximum number of files listed per section. */
const MAX_LISTED_FILES = 5;

/** One section of the renderer (staged, unstaged or untracked). */
function renderFileSection(
  lines: string[],
  theme: any,
  label: string,
  color: string,
  files: string[]
): void {
  if (files.length === 0) return;
  lines.push(theme.fg(color, `${label} (${files.length}):`));
  files.slice(0, MAX_LISTED_FILES).forEach(f => lines.push(`  ${theme.fg("text", f)}`));
  if (files.length > MAX_LISTED_FILES) {
    lines.push(theme.fg("dim", `  ...and ${files.length - MAX_LISTED_FILES} more`));
  }
}

// Optional: Custom renderer
export function renderResult(result: any, options: any, theme: any): any {
  if (result.code !== 0) {
    return new Text(theme.fg("error", `❌ ${result.stderr}`));
  }

  const data = result.data as GitStatusResult | undefined;
  if (!data) {
    return new Text(theme.fg("text", result.stdout));
  }

  const lines: string[] = [];
  lines.push(theme.fg("accent", `📊 Git Status: ${data.branch}`));
  lines.push("");

  renderFileSection(lines, theme, "Staged", "success", data.staged);
  renderFileSection(lines, theme, "Unstaged", "warning", data.unstaged);
  renderFileSection(lines, theme, "Untracked", "muted", data.untracked);

  if (data.totalFiles === 0) {
    lines.push(theme.fg("success", "✓ Working tree clean"));
  }

  return new Text(lines.join("\n"));
}

export default { metadata, schema, execute, renderResult };
