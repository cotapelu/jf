#!/usr/bin/env node
/**
 * Memory Renderer
 *
 * Beautiful UI for memory tool results.
 * Shows memory list, search results, operations.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { styleError } from "../utils/render-utils.js";
import { registerMessageRenderer } from "./registration.js";

interface Memory {
  id: number;
  text: string;
  tags?: string[];
  created: number;
}

interface MemoryDetails {
  action: string;
  memories: Memory[];
  nextId: number;
  query?: string;
  resultCount?: number;
  target?: Memory;
  deletedId?: number;
  clearedCount?: number;
  error?: string;
}

/** Number of matches listed before the output is truncated. */
const MAX_LISTED_MATCHES = 15;
/** Number of characters shown for a memory preview. */
const PREVIEW_LENGTH = 60;

/** Header, action, totals, tool message and error of a memory result. */
function renderMemorySummary(details: MemoryDetails, contentText: string, theme: any): string[] {
  const lines: string[] = [theme.fg("accent", "🧠 Memory").bold()];
  if (details.action) {
    lines.push(`\nAction: ${details.action}`);
  }
  if (details.memories) {
    lines.push(`Total: ${details.memories.length} memories`);
  }
  if (contentText && !contentText.toLowerCase().includes("error")) {
    lines.push(`\n${contentText}`);
  }
  if (details.error) {
    lines.push(`\n${styleError(theme, `❌ ${details.error}`)}`);
  }
  return lines;
}

/** The icon of a memory, depending on whether it matches the search query. */
function memoryIcon(memory: Memory, query: string): string {
  if (!query) return "📝";
  const matches = memory.tags?.some((tag) => tag.toLowerCase().includes(query.toLowerCase()));
  return matches ? "🏷️" : "📝";
}

/** One rendered memory line. */
function memoryEntry(memory: Memory, theme: any): string {
  const id = theme.fg("accent", `#${memory.id}`);
  const preview =
    memory.text.length > PREVIEW_LENGTH ? `${memory.text.substring(0, PREVIEW_LENGTH)}...` : memory.text;
  const text = theme.fg("text", preview);
  const tags = memory.tags && memory.tags.length > 0 ? theme.fg("dim", ` [${memory.tags.join(", ")}]`) : "";
  return `${id} ${text}${tags}`;
}

/** The matches of a search action. */
function renderMemoryMatches(details: MemoryDetails, theme: any): string[] {
  const lines: string[] = [];
  if (details.action !== "search" || !details.resultCount || details.resultCount <= 0) {
    return lines;
  }
  lines.push("\nMatches:");
  const query = details.query || "";
  for (const memory of details.memories.slice(0, MAX_LISTED_MATCHES)) {
    lines.push(`  ${memoryIcon(memory, query)} ${memoryEntry(memory, theme)}`);
  }
  if (details.memories.length > MAX_LISTED_MATCHES) {
    const hidden = details.memories.length - MAX_LISTED_MATCHES;
    lines.push(`  ${theme.fg("dim", `...and ${hidden} more.`)}`);
  }
  return lines;
}

/** The single memory of a get action. */
function renderMemoryTarget(details: MemoryDetails, theme: any): string[] {
  const lines: string[] = [];
  if (details.action !== "get" || !details.target) {
    return lines;
  }
  const memory = details.target;
  lines.push("");
  lines.push(`  ${theme.fg("accent", "Memory #" + memory.id)}`);
  lines.push(`  ${theme.fg("text", memory.text)}`);
  if (memory.tags && memory.tags.length > 0) {
    lines.push(`  ${theme.fg("dim", `Tags: ${memory.tags.join(", ")}`)}`);
  }
  lines.push(`  ${theme.fg("dim", `Created: ${new Date(memory.created).toLocaleString()}`)}`);
  return lines;
}

/**
 * Register the memory renderer.
 */
export function registerMemoryRenderer(api: ExtensionAPI): void {
  registerMessageRenderer(api, "memory_result", (msg: any, _options, theme) => {
    const details = msg.details as MemoryDetails | undefined;
    if (!details) {
      return new Text("🧠 Memory operation");
    }

    const contentText = msg.content?.[0]?.text || "";
    const lines = [
      ...renderMemorySummary(details, contentText, theme),
      ...renderMemoryMatches(details, theme),
      ...renderMemoryTarget(details, theme),
    ];
    return new Text(lines.join("\n"));
  });
}
