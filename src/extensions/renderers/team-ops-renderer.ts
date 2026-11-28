#!/usr/bin/env node
/**
 * Team Ops Renderer
 *
 * Beautiful UI for team_ops tool results.
 * Shows team status, tasks, workspace, messages.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { registerMessageRenderer } from "./registration.js";

interface TeamStatusDetails {
  teamId: string;
  totalAgents: number;
  activeAgents: number;
  pendingTasks: number;
  completedTasks: number;
  agents?: Array<{ id: string; status: string; currentTask?: string }>;
}

interface TeamMessage {
  from: string;
  channel: string;
  content: string;
  timestamp: string;
}

/** Number of messages listed before the output is truncated. */
const MAX_LISTED_MESSAGES = 10;

function renderGetTeamStatus(details: any, _theme: any): string[] {
  const status = details as TeamStatusDetails;
  const lines: string[] = [];
  lines.push(`\nTeam: ${status.teamId}`);
  lines.push(`Agents: ${status.activeAgents}/${status.totalAgents} active`);
  lines.push(`Tasks: ${status.pendingTasks} pending, ${status.completedTasks} completed`);

  if (status.agents && status.agents.length > 0) {
    lines.push("\nAgents:");
    for (const agent of status.agents) {
      const statusIcon = agent.status === "working" ? "🔄" : "💤";
      lines.push(`  ${statusIcon} ${agent.id}: ${agent.status}${agent.currentTask ? ` - ${agent.currentTask.substring(0, 40)}...` : ''}`);
    }
  }
  return lines;
}

function renderGetMessages(details: any, theme: any): string[] {
  const messages = details.messages as TeamMessage[] || [];
  const lines: string[] = [];
  lines.push(`\nMessages (${messages.length}):`);
  for (const msg of messages.slice(0, MAX_LISTED_MESSAGES)) {
    lines.push(`  [${msg.channel}] ${theme.fg("accent", msg.from)}: ${msg.content.substring(0, 60)}${msg.content.length > 60 ? '...' : ''}`);
  }
  if (messages.length > MAX_LISTED_MESSAGES) {
    lines.push(`  ${theme.fg("dim", `...and ${messages.length - MAX_LISTED_MESSAGES} more.`)}`);
  }
  return lines;
}

function renderWorkspaceRead(details: any, theme: any): string[] {
  const lines: string[] = [];
  lines.push(`\nWorkspace key: ${theme.fg("accent", details.key)}`);
  if (details.value !== undefined) {
    lines.push(`Value: ${theme.fg("text", details.value.substring(0, 200))}${details.value.length > 200 ? '...' : ''}`);
  } else {
    lines.push(theme.fg("dim", "No value set"));
  }
  return lines;
}

function renderWorkspaceWrite(details: any, theme: any): string[] {
  return [`\n${theme.fg("success", "✓ Wrote to workspace")}: ${details.key}`];
}

function renderSendMessage(details: any, theme: any): string[] {
  return [`\n${theme.fg("success", "✓ Message sent")} to ${details.channel || 'team.chat'}`];
}

function renderClaimTask(details: any, theme: any): string[] {
  if (details.taskIndex !== undefined) {
    return [`\n${theme.fg("success", "✓ Claimed task")} #${details.taskIndex}`];
  }
  return [`\n${theme.fg("warning", "No tasks available")}`];
}

function renderCompleteTask(details: any, theme: any): string[] {
  return [`\n${theme.fg("success", "✓ Completed task")} #${details.taskIndex}`];
}

function renderReleaseTask(details: any, theme: any): string[] {
  return [`\n${theme.fg("accent", "↩ Released task")} #${details.taskIndex}`];
}

function renderUpdateStatus(details: any, theme: any): string[] {
  return [`\n${theme.fg("accent", "● Status updated")}: ${details.status}`];
}

/** The renderer for every supported team operation. */
const TEAM_RENDERERS: Record<string, (details: any, theme: any) => string[]> = {
  get_team_status: renderGetTeamStatus,
  get_messages: renderGetMessages,
  workspace_read: renderWorkspaceRead,
  workspace_write: renderWorkspaceWrite,
  send_message: renderSendMessage,
  claim_task: renderClaimTask,
  complete_task: renderCompleteTask,
  release_task: renderReleaseTask,
  update_status: renderUpdateStatus,
};

/** Header and tool message of a team operation. */
function renderTeamHeader(msg: any, theme: any): string[] {
  const lines: string[] = [theme.fg("accent", "👥 Team Ops").bold()];
  const contentText = msg.content?.[0]?.text || "";
  if (contentText && !contentText.includes("❌")) {
    lines.push(`\n${theme.fg("text", contentText)}`);
  }
  return lines;
}

/** The body of a team operation, selected by its action. */
function renderTeamAction(details: any, theme: any): string[] {
  const renderer = TEAM_RENDERERS[details.action];
  if (!renderer) {
    return [`\n${theme.fg("warning", `Unknown action: ${details.action}`)}`];
  }
  return renderer(details, theme);
}

export function registerTeamOpsRenderer(api: ExtensionAPI): void {
  registerMessageRenderer(api, "team_ops_result", (msg: any, _options, theme) => {
    const details = msg.details;
    if (!details) {
      return new Text("👥 Team operation");
    }

    const lines = renderTeamHeader(msg, theme);
    if (details.error || msg.isError) {
      lines.push(`\n${theme.fg("error", `❌ ${details.error || "Error occurred"}`)}`);
      return new Text(lines.join("\n"));
    }
    lines.push(...renderTeamAction(details, theme));

    return new Text(lines.join("\n"));
  });
}
