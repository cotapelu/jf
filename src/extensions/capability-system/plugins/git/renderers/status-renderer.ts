#!/usr/bin/env node
/**
 * Git Status Renderer
 */

import { Text } from "@earendil-works/pi-tui";

/** The lines of one file group of the status. */
function renderFileGroup(
  label: string,
  files: string[],
  color: string,
  icon: string,
  theme: any
): string[] {
  const count = theme.fg(files.length > 0 ? color : "text", `${files.length}`);
  const lines = [`${label}: ${count}`];
  if (files.length === 0) return lines;
  return lines.concat(files.map((file) => `  ${theme.fg(color, icon)} ${file}`));
}

export function renderResult(result: any, options: any, theme: any) {
  if (result.isError) {
    return new Text(theme.fg("error", result.details?.error || "Unknown error"), 0, 0);
  }

  const { branch, staged = [], unstaged = [], untracked = [] } = result.details || {};

  const lines = [
    theme.fg("accent", "📋 Git Status").bold(),
    "",
    `Branch: ${theme.fg("muted", branch || "unknown")}`,
    ...renderFileGroup("Staged", staged, "success", "✓", theme),
    ...renderFileGroup("Unstaged", unstaged, "warning", "✗", theme),
    ...renderFileGroup("Untracked", untracked, "dim", "?", theme),
  ].filter(Boolean);

  return new Text(lines.join('\n'), 0, 0);
}

export default { renderResult };
