import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import autoContinue from "../auto-continue.js";

type Handler = (args: string, ctx: unknown) => void | Promise<void>;

interface MockPi {
  on: ReturnType<typeof vi.fn>;
  registerCommand: ReturnType<typeof vi.fn>;
  sendMessage: ReturnType<typeof vi.fn>;
}

function createMockPi(): MockPi {
  return {
    on: vi.fn(),
    registerCommand: vi.fn(),
    sendMessage: vi.fn(),
  };
}

function createMockContext(options: { hasUI?: boolean; idle?: boolean } = {}): any {
  return {
    hasUI: options.hasUI ?? false,
    isIdle: vi.fn(() => options.idle ?? true),
    ui: { notify: vi.fn() },
  };
}

function registeredHandler(mockPi: MockPi): Handler {
  const call = mockPi.registerCommand.mock.calls[0];
  return call[1].handler as Handler;
}

function registeredEvent(mockPi: MockPi, event: string): (() => void) | undefined {
  const call = mockPi.on.mock.calls.find(([name]) => name === event);
  return call?.[1] as (() => void) | undefined;
}

describe("auto-continue extension", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("registers the /gnpi command and the lifecycle events", () => {
    const mockPi = createMockPi();

    autoContinue(mockPi as any);

    expect(mockPi.registerCommand).toHaveBeenCalledTimes(1);
    expect(mockPi.registerCommand.mock.calls[0][0]).toBe("gnpi");
    expect(typeof registeredHandler(mockPi)).toBe("function");
    expect(registeredEvent(mockPi, "agent_end")).toBeTypeOf("function");
    expect(registeredEvent(mockPi, "session_compact")).toBeTypeOf("function");
    expect(registeredEvent(mockPi, "session_shutdown")).toBeTypeOf("function");
  });

  it("does not send a follow-up while auto-continue is disabled", () => {
    const mockPi = createMockPi();
    autoContinue(mockPi as any);

    registeredEvent(mockPi, "agent_end")?.();
    vi.advanceTimersByTime(120_000);

    expect(mockPi.sendMessage).not.toHaveBeenCalled();
  });

  it("sends a follow-up after the idle timeout once enabled", async () => {
    const mockPi = createMockPi();
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("on", createMockContext());

    registeredEvent(mockPi, "agent_end")?.();
    vi.advanceTimersByTime(30_000);

    expect(mockPi.sendMessage).toHaveBeenCalledTimes(1);
    const [payload, options] = mockPi.sendMessage.mock.calls[0];
    expect(payload).toMatchObject({ customType: "auto-continue", display: false });
    expect(typeof payload.content).toBe("string");
    expect(payload.content.length).toBeGreaterThan(0);
    expect(options).toEqual({ triggerTurn: true, deliverAs: "followUp" });
  });

  it("disables auto-continue and cancels the pending timer", async () => {
    const mockPi = createMockPi();
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("on", createMockContext());
    registeredEvent(mockPi, "agent_end")?.();
    await registeredHandler(mockPi)("off", createMockContext());
    vi.advanceTimersByTime(120_000);

    expect(mockPi.sendMessage).not.toHaveBeenCalled();
  });

  it("toggles auto-continue when no explicit state is given", async () => {
    const mockPi = createMockPi();
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("", createMockContext());
    registeredEvent(mockPi, "agent_end")?.();
    vi.advanceTimersByTime(30_000);
    expect(mockPi.sendMessage).toHaveBeenCalledTimes(1);

    await registeredHandler(mockPi)("", createMockContext());
    registeredEvent(mockPi, "agent_end")?.();
    vi.advanceTimersByTime(120_000);
    expect(mockPi.sendMessage).toHaveBeenCalledTimes(1);
  });

  it("accepts a numeric timeout in seconds", async () => {
    const mockPi = createMockPi();
    const context = createMockContext({ hasUI: true });
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("5", context);

    expect(context.ui.notify).toHaveBeenCalledWith("Auto-continue timeout set to 5 giây", "info");

    // A timeout value only configures the delay; auto-continue still has to be enabled.
    registeredEvent(mockPi, "agent_end")?.();
    vi.advanceTimersByTime(60_000);
    expect(mockPi.sendMessage).not.toHaveBeenCalled();

    await registeredHandler(mockPi)("on", context);
    registeredEvent(mockPi, "agent_end")?.();
    vi.advanceTimersByTime(4_999);
    expect(mockPi.sendMessage).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(mockPi.sendMessage).toHaveBeenCalledTimes(1);
  });

  it("notifies the UI when auto-continue is enabled or disabled", async () => {
    const mockPi = createMockPi();
    const context = createMockContext({ hasUI: true });
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("on", context);
    expect(context.ui.notify).toHaveBeenCalledWith("Auto-continue đã BẬT - 30s timeout", "info");

    await registeredHandler(mockPi)("off", context);
    expect(context.ui.notify).toHaveBeenCalledWith("Auto-continue đã TẮT", "info");
  });

  it("does not notify the UI when the context has no UI", async () => {
    const mockPi = createMockPi();
    const context = createMockContext({ hasUI: false });
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("on", context);

    expect(context.ui.notify).not.toHaveBeenCalled();
  });

  it("clears the pending timer on session shutdown", async () => {
    const mockPi = createMockPi();
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("on", createMockContext());
    registeredEvent(mockPi, "agent_end")?.();
    registeredEvent(mockPi, "session_shutdown")?.();
    vi.advanceTimersByTime(120_000);

    expect(mockPi.sendMessage).not.toHaveBeenCalled();
  });

  it("restarts the idle timer after a session compaction", async () => {
    const mockPi = createMockPi();
    autoContinue(mockPi as any);

    await registeredHandler(mockPi)("on", createMockContext());
    registeredEvent(mockPi, "session_compact")?.();
    vi.advanceTimersByTime(30_000);

    expect(mockPi.sendMessage).toHaveBeenCalledTimes(1);
  });
});
