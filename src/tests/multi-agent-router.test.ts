import { describe, it, expect, vi, beforeEach } from "vitest";

const parentTools = {
  spawnChild: vi.fn(),
  sendMessage: vi.fn(),
  awaitResult: vi.fn(),
  listChildren: vi.fn(),
  terminateChild: vi.fn(),
};

vi.mock("../tools/multi-agent/parent-tools.js", () => ({
  ...parentTools,
  setRuntime: vi.fn(),
}));

const { createMultiAgentTool } = await import("../tools/multi-agent/router.js");
const { executeOperation, parseOperationParams } = await import(
  "../tools/multi-agent/operations.js"
);

function textResult(text: string, details?: unknown) {
  return { content: [{ type: "text", text }], details };
}

describe("multi-agent parameter validation", () => {
  it("accepts a valid parameter object", () => {
    const params = { operation: "list_children" };

    expect(parseOperationParams(params)).toBe(params);
  });

  it("rejects a missing or malformed parameter object", () => {
    expect(() => parseOperationParams(null)).toThrow(/expected an object/);
    expect(() => parseOperationParams(undefined)).toThrow(/expected an object/);
    expect(() => parseOperationParams("spawn_child")).toThrow(/expected an object/);
    expect(() => parseOperationParams([])).toThrow(/expected an object/);
  });

  it("rejects a missing operation", () => {
    expect(() => parseOperationParams({})).toThrow(/'operation' is required/);
    expect(() => parseOperationParams({ operation: "" })).toThrow(/'operation' is required/);
    expect(() => parseOperationParams({ operation: 42 })).toThrow(/'operation' is required/);
  });
});

describe("multi-agent operations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("spawns a child with the default type", async () => {
    parentTools.spawnChild.mockResolvedValue(textResult("Spawned child c1", { childId: "c1" }));

    const result = await executeOperation({ operation: "spawn_child", mission: "do it" });

    expect(parentTools.spawnChild).toHaveBeenCalledWith({
      type: "llm",
      mission: "do it",
      context: undefined,
      tools: undefined,
    });
    expect(result.content[0].text).toBe("Spawned child c1");
  });

  it("requires a mission for spawn_child", async () => {
    await expect(executeOperation({ operation: "spawn_child" })).rejects.toThrow(
      "mission is required for spawn_child",
    );
  });

  it("sends a message to a child", async () => {
    parentTools.sendMessage.mockResolvedValue(textResult("Message sent to child c1"));

    await executeOperation({
      operation: "send_message",
      childId: "c1",
      message: { type: "task" },
    });

    expect(parentTools.sendMessage).toHaveBeenCalledWith({
      childId: "c1",
      message: { type: "task" },
    });
  });

  it("requires a child id and a message for send_message", async () => {
    await expect(executeOperation({ operation: "send_message" })).rejects.toThrow(
      "childId is required for send_message",
    );
    await expect(
      executeOperation({ operation: "send_message", childId: "c1" }),
    ).rejects.toThrow("message is required for send_message");
  });

  it("awaits a result with the given timeout", async () => {
    parentTools.awaitResult.mockResolvedValue(textResult("Result received", null));

    await executeOperation({ operation: "await_result", childId: "c1", timeoutMs: 500 });

    expect(parentTools.awaitResult).toHaveBeenCalledWith({ childId: "c1", timeoutMs: 500 });
  });

  it("requires a child id for await_result", async () => {
    await expect(executeOperation({ operation: "await_result" })).rejects.toThrow(
      "childId is required for await_result",
    );
  });

  it("lists the children", async () => {
    parentTools.listChildren.mockResolvedValue(textResult("No children", []));

    await executeOperation({ operation: "list_children", status: "running" });

    expect(parentTools.listChildren).toHaveBeenCalledWith({ status: "running" });
  });

  it("terminates a child", async () => {
    parentTools.terminateChild.mockResolvedValue(textResult("Child c1 terminated"));

    await executeOperation({ operation: "terminate_child", childId: "c1", force: true });

    expect(parentTools.terminateChild).toHaveBeenCalledWith({ childId: "c1", force: true });
  });

  it("requires a child id for terminate_child", async () => {
    await expect(executeOperation({ operation: "terminate_child" })).rejects.toThrow(
      "childId is required for terminate_child",
    );
  });

  it("rejects an unknown operation", async () => {
    await expect(executeOperation({ operation: "nope" })).rejects.toThrow(
      "Unknown operation: nope",
    );
  });
});

describe("multi-agent tool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes the tool metadata", () => {
    const tool = createMultiAgentTool();

    expect(tool.name).toBe("multi-agent");
    expect(tool.label).toBe("Multi-Agent Orchestration");
    expect(tool.description.length).toBeGreaterThan(0);
    expect(tool.parameters).toBeDefined();
  });

  it("returns the operation result as tool content", async () => {
    parentTools.listChildren.mockResolvedValue(textResult("No children", []));
    const tool = createMultiAgentTool();

    const result = await tool.execute("call-1", { operation: "list_children" });

    expect(result.content).toEqual([{ type: "text", text: "No children" }]);
    expect(result.details).toEqual([]);
  });

  it("reports an unknown operation as an error result", async () => {
    const tool = createMultiAgentTool();

    const result = await tool.execute("call-1", { operation: "nope" });

    expect(result.content[0].text).toBe("Error: Unknown operation: nope");
    expect(result.details).toEqual({ operation: "nope", error: "Unknown operation: nope" });
  });

  it("reports invalid parameters as an error result", async () => {
    const tool = createMultiAgentTool();

    const result = await tool.execute("call-1", null);

    expect(result.content[0].text).toContain("Error:");
    expect(result.details).toMatchObject({ operation: "unknown" });
  });

  it("reports a failed operation as an error result", async () => {
    parentTools.spawnChild.mockRejectedValue(new Error("runtime not ready"));
    const tool = createMultiAgentTool();

    const result = await tool.execute("call-1", { operation: "spawn_child", mission: "m" });

    expect(result.content[0].text).toBe("Error: runtime not ready");
    expect(result.details).toEqual({ operation: "spawn_child", error: "runtime not ready" });
  });
});
