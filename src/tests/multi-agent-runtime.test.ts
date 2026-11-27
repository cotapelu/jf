import { describe, it, expect, vi, beforeEach } from "vitest";

class FakeWorker {
  static instances: FakeWorker[] = [];
  path: string;
  options: unknown;
  handlers = new Map<string, (payload: unknown) => void>();
  messages: unknown[] = [];
  terminated = false;

  constructor(path: string, options: unknown) {
    this.path = path;
    this.options = options;
    FakeWorker.instances.push(this);
  }

  on(event: string, handler: (payload: unknown) => void): void {
    this.handlers.set(event, handler);
  }

  postMessage(message: unknown): void {
    this.messages.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  emit(event: string, payload: unknown): void {
    this.handlers.get(event)?.(payload);
  }
}

vi.mock("node:worker_threads", () => ({ Worker: FakeWorker }));

const { MultiAgentRuntime } = await import("../tools/multi-agent/runtime.js");

function createRuntime(): any {
  const runtime = new MultiAgentRuntime();
  runtime.setParentConfig({
    cwd: "/tmp",
    agentDir: "/tmp",
    model: "test/model",
    thinkingLevel: "medium",
    tools: [],
  });
  return runtime;
}

const spawnParams = {
  type: "llm" as const,
  mission: "do the work",
  context: { key: "value" },
  tools: ["read"],
};

describe("MultiAgentRuntime", () => {
  beforeEach(() => {
    FakeWorker.instances = [];
  });

  it("refuses to spawn without a parent config", async () => {
    const runtime = new MultiAgentRuntime();

    await expect(runtime.spawnChild(spawnParams)).rejects.toThrow(
      "Parent config not set. Call setParentConfig() first.",
    );
  });

  it("spawns a worker, tracks the child and sends the task", async () => {
    const runtime = createRuntime();

    const childId = await runtime.spawnChild(spawnParams);

    expect(childId).toMatch(/^child-1-/);
    expect(FakeWorker.instances).toHaveLength(1);
    expect(FakeWorker.instances[0].path).toContain("child-worker.js");
    expect(FakeWorker.instances[0].messages).toHaveLength(1);
    expect(FakeWorker.instances[0].messages[0]).toMatchObject({
      type: "task",
      payload: { mission: "do the work", context: { key: "value" }, tools: ["read"] },
    });
    const child = runtime.getChild(childId);
    expect(child).toMatchObject({ id: childId, status: "running", mission: "do the work" });
  });

  it("passes the parent configuration to the worker", async () => {
    const runtime = createRuntime();

    await runtime.spawnChild(spawnParams);

    const workerData = (FakeWorker.instances[0].options as { workerData: Record<string, unknown> })
      .workerData;
    expect(workerData.model).toBe("test/model");
    expect(workerData.thinkingLevel).toBe("medium");
    expect(workerData.mission).toBe("do the work");
  });

  it("updates the child status from worker messages", async () => {
    const runtime = createRuntime();
    const childId = await runtime.spawnChild(spawnParams);
    const worker = FakeWorker.instances[0];

    worker.emit("message", { type: "question" });
    expect(runtime.getChild(childId)?.status).toBe("waiting-input");

    worker.emit("message", { type: "result", payload: { output: "done" } });
    expect(runtime.getChild(childId)).toMatchObject({ status: "completed", result: "done" });

    worker.emit("message", { type: "error", payload: { message: "boom" } });
    expect(runtime.getChild(childId)).toMatchObject({ status: "error", error: "boom" });
  });

  it("records a worker error", async () => {
    const runtime = createRuntime();
    const childId = await runtime.spawnChild(spawnParams);

    FakeWorker.instances[0].emit("error", new Error("worker failed"));

    expect(runtime.getChild(childId)).toMatchObject({ status: "error", error: "worker failed" });
  });

  it("marks the child as error when the worker exits with a non-zero code", async () => {
    const runtime = createRuntime();
    const childId = await runtime.spawnChild(spawnParams);

    FakeWorker.instances[0].emit("exit", 3);

    expect(runtime.getChild(childId)).toMatchObject({
      status: "error",
      error: "Worker exited with code 3",
    });
  });

  it("marks the child as completed when the worker exits cleanly", async () => {
    const runtime = createRuntime();
    const childId = await runtime.spawnChild(spawnParams);

    FakeWorker.instances[0].emit("exit", 0);

    expect(runtime.getChild(childId)?.status).toBe("completed");
  });

  it("lists the children and filters them by status", async () => {
    const runtime = createRuntime();
    const first = await runtime.spawnChild(spawnParams);
    await runtime.spawnChild(spawnParams);

    expect(runtime.listChildren()).toHaveLength(2);
    expect(runtime.listChildren("error")).toHaveLength(0);
    expect(runtime.listChildren("running").map((child: any) => child.id)).toContain(first);
  });

  it("terminates a child and marks it as terminated", async () => {
    const runtime = createRuntime();
    const childId = await runtime.spawnChild(spawnParams);

    await runtime.terminateChild(childId, true);

    expect(FakeWorker.instances[0].terminated).toBe(true);
    expect(runtime.getChild(childId)?.status).toBe("terminated");
  });

  it("terminates a child gracefully before forcing it", async () => {
    vi.useFakeTimers();
    try {
      const runtime = createRuntime();
      const childId = await runtime.spawnChild(spawnParams);

      const termination = runtime.terminateChild(childId, false);
      expect(FakeWorker.instances[0].messages[1]).toEqual({ type: "cancel" });
      await vi.advanceTimersByTimeAsync(1000);

      await termination;
      expect(runtime.getChild(childId)?.status).toBe("terminated");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the parent agent reference", () => {
    const runtime = new MultiAgentRuntime();
    const agent = { id: "parent" };

    runtime.setParentAgent(agent);

    expect(runtime.onChildMessage("child-1", () => {})).toBeTypeOf("function");
  });

  it("rejects operations for an unknown child", async () => {
    const runtime = createRuntime();

    expect(() => runtime.sendToChild("missing", { type: "task" })).toThrow(
      "Child not found: missing",
    );
    await expect(runtime.terminateChild("missing")).rejects.toThrow("Child not found: missing");
    expect(runtime.getChild("missing")).toBeNull();
  });
});
