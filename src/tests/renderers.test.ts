import { describe, expect, it } from "vitest";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerBranchSummaryRenderer } from "../extensions/renderers/branch-summary-renderer.js";
import { registerMemoryRenderer } from "../extensions/renderers/memory-renderer.js";
import { registerTeamOpsRenderer } from "../extensions/renderers/team-ops-renderer.js";
import { registerTodosRenderer } from "../extensions/renderers/todos-renderer.js";

/** A styled fragment that keeps the plain text for assertions. */
class FakeStyle {
  constructor(readonly text: string) {}
  bold(): string {
    return this.text;
  }
  toString(): string {
    return this.text;
  }
}

const theme = {
  fg: (_color: string, text: string) => new FakeStyle(text),
};

type RenderCallback = (msg: unknown, options: unknown, theme: unknown) => { render(width: number): readonly string[] };

/** Capture the renderer that the extension registers. */
function captureRenderer(register: (api: ExtensionAPI) => void): RenderCallback {
  let captured: RenderCallback | undefined;
  const api = {
    registerMessageRenderer: (_type: string, callback: RenderCallback) => {
      captured = callback;
    },
  } as unknown as ExtensionAPI;
  register(api);
  if (!captured) throw new Error("no renderer was registered");
  return captured;
}

/** Render a message and return the plain text. */
function renderText(callback: RenderCallback, msg: unknown): string {
  return callback(msg, {}, theme).render(400).join("\n");
}

describe("message renderers", () => {
  it("registers a renderer only when the API supports it", () => {
    const api = {} as ExtensionAPI;

    expect(() => registerMemoryRenderer(api)).not.toThrow();
    expect(() => registerTodosRenderer(api)).not.toThrow();
    expect(() => registerTeamOpsRenderer(api)).not.toThrow();
    expect(() => registerBranchSummaryRenderer(api)).not.toThrow();
  });

  it("renders the memory list with the total count", () => {
    const callback = captureRenderer(registerMemoryRenderer);

    const text = renderText(callback, {
      details: {
        action: "list",
        memories: [
          { id: 1, text: "first memory", tags: ["work"], created: 1_700_000_000_000 },
          { id: 2, text: "second memory", created: 1_700_000_000_000 },
        ],
        nextId: 3,
      },
      content: [{ text: "stored 2 memories" }],
    });

    expect(text).toContain("🧠 Memory");
    expect(text).toContain("Action: list");
    expect(text).toContain("Total: 2 memories");
    expect(text).toContain("stored 2 memories");
    // The list action reports the total; the entries are only listed for a search.
    expect(text).not.toContain("first memory");
  });

  it("renders the memory error state", () => {
    const callback = captureRenderer(registerMemoryRenderer);

    const text = renderText(callback, {
      details: { action: "add", memories: [], nextId: 1, error: "memory limit reached" },
      content: [{ text: "Error: memory limit reached" }],
    });

    expect(text).toContain("❌ memory limit reached");
    expect(text).not.toContain("Error: memory limit reached");
  });

  it("renders the memory search matches", () => {
    const callback = captureRenderer(registerMemoryRenderer);

    const text = renderText(callback, {
      details: {
        action: "search",
        memories: Array.from({ length: 20 }, (_, index) => ({
          id: index,
          text: `memory ${index}`,
          tags: index === 0 ? ["needle"] : undefined,
          created: 1_700_000_000_000,
        })),
        nextId: 20,
        query: "needle",
        resultCount: 20,
      },
      content: [],
    });

    expect(text).toContain("Matches:");
    expect(text).toContain("🏷️");
    expect(text).toContain("...and 5 more.");
  });

  it("renders a single memory with its tags", () => {
    const callback = captureRenderer(registerMemoryRenderer);

    const text = renderText(callback, {
      details: {
        action: "get",
        memories: [],
        nextId: 2,
        target: { id: 7, text: "target memory", tags: ["alpha"], created: 1_700_000_000_000 },
      },
      content: [],
    });

    expect(text).toContain("Memory #7");
    expect(text).toContain("target memory");
    expect(text).toContain("Tags: alpha");
    expect(text).toContain("Created:");
  });

  it("renders the fallback when the memory details are missing", () => {
    const callback = captureRenderer(registerMemoryRenderer);

    expect(renderText(callback, { content: [] })).toContain("🧠 Memory operation");
  });

  it("renders the todo progress bar and the task list", () => {
    const callback = captureRenderer(registerTodosRenderer);

    const text = renderText(callback, {
      details: {
        action: "list",
        totalTasks: 4,
        completedTasks: 2,
        message: "todo list updated",
        phases: [
          {
            name: "Phase 1",
            tasks: [
              { id: "task-1", content: "first task", status: "completed" },
              { id: "task-2", content: "second task", status: "in_progress" },
              { id: "task-3", content: "third task", status: "pending" },
              { id: "task-4", content: "fourth task", status: "abandoned" },
            ],
          },
        ],
      },
      content: [],
    });

    expect(text).toContain("📋 TODO List");
    expect(text).toContain("Progress: 2/4 (50%)");
    expect(text).toContain("█".repeat(10));
    expect(text).toContain("todo list updated");
    expect(text).toContain("Phase 1");
    expect(text).toContain("✅ first task");
    expect(text).toContain("🔄 second task");
    expect(text).toContain("⏳ third task");
    expect(text).toContain("❌ fourth task");
    expect(text).toContain("ID: task-1");
  });

  it("renders an empty todo list", () => {
    const callback = captureRenderer(registerTodosRenderer);

    const text = renderText(callback, {
      details: { action: "list", totalTasks: 0, completedTasks: 0, phases: [] },
      content: [],
    });

    expect(text).toContain("Progress: 0/0 (0%)");
    expect(text).toContain("░".repeat(20));
  });

  it("renders a memory search without a query", () => {
    const callback = captureRenderer(registerMemoryRenderer);

    const text = renderText(callback, {
      details: {
        action: "search",
        memories: [{ id: 3, text: "plain memory", created: 1_700_000_000_000 }],
        nextId: 4,
        resultCount: 1,
      },
      content: [],
    });

    expect(text).toContain("📝");
  });

  it("renders the fallback when the todo details are missing", () => {
    const callback = captureRenderer(registerTodosRenderer);

    expect(renderText(callback, { content: [] })).toContain("📋 Todo operation completed");
  });

  it("renders the team status with its agents", () => {
    const callback = captureRenderer(registerTeamOpsRenderer);

    const text = renderText(callback, {
      details: {
        action: "get_team_status",
        teamId: "team-1",
        totalAgents: 2,
        activeAgents: 1,
        pendingTasks: 3,
        completedTasks: 4,
        agents: [
          { id: "agent-1", status: "working", currentTask: "a long task description that should be truncated" },
          { id: "agent-2", status: "idle" },
        ],
      },
      content: [{ text: "team status loaded" }],
    });

    expect(text).toContain("👥 Team Ops");
    expect(text).toContain("Team: team-1");
    expect(text).toContain("Agents: 1/2 active");
    expect(text).toContain("Tasks: 3 pending, 4 completed");
    expect(text).toContain("🔄 agent-1: working");
    expect(text).toContain("💤 agent-2: idle");
  });

  it("renders the team error state", () => {
    const callback = captureRenderer(registerTeamOpsRenderer);

    const text = renderText(callback, {
      details: { action: "get_team_status", error: "team not found" },
      content: [],
      isError: true,
    });

    expect(text).toContain("❌ team not found");
  });

  it("renders an unknown team action", () => {
    const callback = captureRenderer(registerTeamOpsRenderer);

    const text = renderText(callback, {
      details: { action: "does_not_exist" },
      content: [],
    });

    expect(text).toContain("Unknown action: does_not_exist");
  });

  it("renders the team workspace value", () => {
    const callback = captureRenderer(registerTeamOpsRenderer);

    const text = renderText(callback, {
      details: { action: "workspace_read", key: "notes", value: "workspace content" },
      content: [],
    });

    expect(text).toContain("Workspace key: notes");
    expect(text).toContain("workspace content");
  });

  it("renders every team operation", () => {
    const callback = captureRenderer(registerTeamOpsRenderer);
    const cases: Array<{ details: unknown; expected: string[] }> = [
      {
        details: {
          action: "get_messages",
          messages: Array.from({ length: 12 }, (_, index) => ({
            from: `agent-${index}`,
            channel: "team.chat",
            content: `message ${index}`,
            timestamp: "2026-01-01T00:00:00.000Z",
          })),
        },
        expected: ["Messages (12):", "[team.chat] agent-0: message 0", "...and 2 more."],
      },
      {
        details: { action: "workspace_read", key: "notes" },
        expected: ["Workspace key: notes", "No value set"],
      },
      {
        details: { action: "workspace_write", key: "notes" },
        expected: ["✓ Wrote to workspace: notes"],
      },
      {
        details: { action: "send_message", channel: "ops" },
        expected: ["✓ Message sent to ops"],
      },
      {
        details: { action: "send_message" },
        expected: ["✓ Message sent to team.chat"],
      },
      {
        details: { action: "claim_task", taskIndex: 2 },
        expected: ["✓ Claimed task #2"],
      },
      {
        details: { action: "claim_task" },
        expected: ["No tasks available"],
      },
      {
        details: { action: "complete_task", taskIndex: 3 },
        expected: ["✓ Completed task #3"],
      },
      {
        details: { action: "release_task", taskIndex: 4 },
        expected: ["↩ Released task #4"],
      },
      {
        details: { action: "update_status", status: "busy" },
        expected: ["● Status updated: busy"],
      },
    ];

    for (const testCase of cases) {
      const text = renderText(callback, { details: testCase.details, content: [] });
      for (const expected of testCase.expected) {
        expect(text).toContain(expected);
      }
    }
  });

  it("renders the branch summary with its details", () => {
    const callback = captureRenderer(registerBranchSummaryRenderer);

    const text = renderText(callback, {
      details: { fromId: "entry-1", summary: "branch summary text", details: { files: 3 } },
      content: [],
    });

    expect(text).toContain("🌿 Branch Summary");
    expect(text).toContain("branch summary text");
    expect(text).toContain("From entry: entry-1");
    expect(text).toContain("Additional context:");
    expect(text).toContain("\"files\": 3");
  });

  it("renders a branch summary without summary text and with string details", () => {
    const callback = captureRenderer(registerBranchSummaryRenderer);

    const text = renderText(callback, {
      details: { fromId: "", summary: "", details: "plain context" },
      content: [],
    });

    expect(text).toContain("🌿 Branch Summary");
    expect(text).toContain("Additional context:");
    expect(text).toContain("plain context");
  });

  it("renders the fallback when the branch details are missing", () => {
    const callback = captureRenderer(registerBranchSummaryRenderer);

    expect(renderText(callback, { content: [] })).toContain("🌿 Branch point");
  });
});
