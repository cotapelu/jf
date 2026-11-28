#!/usr/bin/env node

/**
 * Branch Summary Renderer
 *
 * Beautiful UI for branch_summary entries.
 * Shows branch point, summary, and branch tree structure.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { registerMessageRenderer } from "./registration.js";

interface BranchSummaryDetails {
  fromId: string;
  summary: string;
  details?: any;
}

/** Width of the separator below the branch summary. */
const SEPARATOR_WIDTH = 40;

/** The summary text and the branch point it belongs to. */
function renderBranchSummary(details: BranchSummaryDetails, theme: any): string[] {
  const lines: string[] = [];
  if (details.summary) {
    lines.push("");
    lines.push(theme.fg("text", details.summary));
  }
  if (details.fromId) {
    lines.push(`\nFrom entry: ${theme.fg("accent", details.fromId)}`);
  }
  return lines;
}

/** The additional context of a branch summary. */
function renderBranchDetails(details: BranchSummaryDetails, theme: any): string[] {
  if (!details.details) {
    return [];
  }
  const detailStr =
    typeof details.details === "string" ? details.details : JSON.stringify(details.details, null, 2);
  return ["\nAdditional context:", theme.fg("dim", detailStr)];
}

/**
 * Register the branch summary renderer.
 */
export function registerBranchSummaryRenderer(api: ExtensionAPI): void {
  registerMessageRenderer(api, "branch_summary", (msg: any, _options, theme) => {
    const details = msg.details as BranchSummaryDetails | undefined;
    if (!details) {
      return new Text("🌿 Branch point");
    }

    const lines: string[] = [theme.fg("accent", "🌿 Branch Summary").bold()];
    lines.push(...renderBranchSummary(details, theme));
    lines.push(...renderBranchDetails(details, theme));
    lines.push("\n" + theme.fg("border", "─".repeat(SEPARATOR_WIDTH)));

    return new Text(lines.join("\n"));
  });
}
