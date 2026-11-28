#!/usr/bin/env node
/**
 * Todos Renderer
 *
 * Beautiful UI for todo tool results.
 * Shows phases, tasks with status icons, progress bar.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { registerMessageRenderer } from "./registration.js";

interface TodoPhase {
  name: string;
  tasks: Array<{
    id: string;
    content: string;
    status: "pending" | "in_progress" | "completed" | "abandoned";
  }>;
}

interface TodoDetails {
  action: "list" | "add_phase" | "add_task" | "update" | "remove_task" | "delete";
  phases?: TodoPhase[];
  totalTasks?: number;
  completedTasks?: number;
  message?: string;
}

/** Width of the progress bar. */
const PROGRESS_BAR_LENGTH = 20;

function getStatusIcon(status: string): string {
  switch (status) {
    case "completed": return "✅";
    case "in_progress": return "🔄";
    case "abandoned": return "❌";
    default: return "⏳";
  }
}

function getStatusColor(status: string, theme: any): (text: string) => string {
  switch (status) {
    case "completed": return (text: string) => theme.fg("success", text);
    case "in_progress": return (text: string) => theme.fg("warning", text);
    case "abandoned": return (text: string) => theme.fg("error", text);
    default: return (text: string) => theme.fg("text", text);
  }
}

/** The progress counter and the progress bar. */
function renderProgress(details: TodoDetails, theme: any): string[] {
  if (details.totalTasks === undefined || details.completedTasks === undefined) {
    return [];
  }
  const percent =
    details.totalTasks > 0 ? Math.round((details.completedTasks / details.totalTasks) * 100) : 0;
  const filled = Math.round((PROGRESS_BAR_LENGTH * percent) / 100);
  const bar = "█".repeat(filled) + "░".repeat(PROGRESS_BAR_LENGTH - filled);
  return [
    `\nProgress: ${details.completedTasks}/${details.totalTasks} (${percent}%)`,
    theme.fg(percent === 100 ? "success" : "accent", bar),
  ];
}

/** The phases with their tasks. */
function renderPhases(details: TodoDetails, theme: any): string[] {
  const lines: string[] = [];
  if (!details.phases || details.phases.length === 0) {
    return lines;
  }
  lines.push("");
  for (const phase of details.phases) {
    lines.push(theme.fg("accent", `\n${phase.name}`).bold());
    for (const task of phase.tasks) {
      const icon = getStatusIcon(task.status);
      const statusColor = getStatusColor(task.status, theme);
      lines.push(statusColor(`  ${icon} ${task.content}`));
      lines.push(theme.fg("dim", `    ID: ${task.id}`));
    }
  }
  return lines;
}

/**
 * Register the todos renderer.
 */
export function registerTodosRenderer(api: ExtensionAPI): void {
  registerMessageRenderer(api, "todos_result", (msg: any, _options, theme) => {
    const details = msg.details as TodoDetails | undefined;
    if (!details) {
      return new Text("📋 Todo operation completed");
    }

    const lines: string[] = [theme.fg("accent", "📋 TODO List").bold()];
    lines.push(...renderProgress(details, theme));
    if (details.message) {
      lines.push(`\n${theme.fg("text", details.message)}`);
    }
    lines.push(...renderPhases(details, theme));

    return new Text(lines.join("\n"));
  });
}
