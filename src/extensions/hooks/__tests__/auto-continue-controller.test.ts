import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  AutoContinueController,
  parseAutoContinueCommand,
  type AutoContinueContext,
  type AutoContinueHost,
} from "../auto-continue-controller.js";

function createHost(): AutoContinueHost & { sendMessage: ReturnType<typeof vi.fn> } {
  return { sendMessage: vi.fn() };
}

function createContext(options: { hasUI?: boolean; idle?: boolean } = {}): AutoContinueContext & {
  ui: { notify: ReturnType<typeof vi.fn> };
} {
  return {
    hasUI: options.hasUI ?? false,
    isIdle: () => options.idle ?? true,
    ui: { notify: vi.fn() },
  };
}

describe("parseAutoContinueCommand", () => {
  it("recognises the on and off states", () => {
    expect(parseAutoContinueCommand("on")).toEqual({ command: "on" });
    expect(parseAutoContinueCommand("ON")).toEqual({ command: "on" });
    expect(parseAutoContinueCommand("1")).toEqual({ command: "on" });
    expect(parseAutoContinueCommand("off")).toEqual({ command: "off" });
    expect(parseAutoContinueCommand("0")).toEqual({ command: "off" });
  });

  it("recognises a timeout in seconds", () => {
    expect(parseAutoContinueCommand("45")).toEqual({ command: "timeout", timeoutSeconds: 45 });
    expect(parseAutoContinueCommand("  12  ")).toEqual({ command: "timeout", timeoutSeconds: 12 });
  });

  it("falls back to a toggle for unknown or empty input", () => {
    expect(parseAutoContinueCommand("")).toEqual({ command: "toggle" });
    expect(parseAutoContinueCommand("   ")).toEqual({ command: "toggle" });
    expect(parseAutoContinueCommand("maybe")).toEqual({ command: "toggle" });
    expect(parseAutoContinueCommand("0.5")).toEqual({ command: "toggle" });
    expect(parseAutoContinueCommand("-3")).toEqual({ command: "toggle" });
  });

  it("never throws on a non-string argument", () => {
    expect(parseAutoContinueCommand(undefined as unknown as string)).toEqual({ command: "toggle" });
  });
});

describe("AutoContinueController", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts disabled with the default timeout", () => {
    const controller = new AutoContinueController(createHost());

    expect(controller.isEnabled).toBe(false);
    expect(controller.timeoutMs).toBe(30_000);
  });

  it("sends the follow-up message when the idle timeout expires", () => {
    const host = createHost();
    const controller = new AutoContinueController(host, { getMessage: () => "keep going" });

    controller.enable(createContext());
    vi.advanceTimersByTime(30_000);

    expect(host.sendMessage).toHaveBeenCalledWith(
      { customType: "auto-continue", content: "keep going", display: false },
      { triggerTurn: true, deliverAs: "followUp" },
    );
  });

  it("does not arm the timer while the session is busy", () => {
    const host = createHost();
    const controller = new AutoContinueController(host);

    controller.enable(createContext({ idle: false }));
    vi.advanceTimersByTime(60_000);

    expect(host.sendMessage).not.toHaveBeenCalled();
  });

  it("arms the timer on an idle signal only while enabled", () => {
    const host = createHost();
    const controller = new AutoContinueController(host);

    controller.handleIdleSignal();
    vi.advanceTimersByTime(60_000);
    expect(host.sendMessage).not.toHaveBeenCalled();

    controller.enable(createContext());
    controller.handleIdleSignal();
    vi.advanceTimersByTime(30_000);
    expect(host.sendMessage).toHaveBeenCalledTimes(1);
  });

  it("keeps a single pending timer", () => {
    const host = createHost();
    const controller = new AutoContinueController(host);

    controller.enable(createContext());
    controller.handleIdleSignal();
    controller.handleIdleSignal();
    vi.advanceTimersByTime(30_000);

    expect(host.sendMessage).toHaveBeenCalledTimes(1);
  });

  it("cancels the timer on shutdown", () => {
    const host = createHost();
    const controller = new AutoContinueController(host);

    controller.enable(createContext());
    controller.handleShutdown();
    vi.advanceTimersByTime(60_000);

    expect(host.sendMessage).not.toHaveBeenCalled();
  });

  it("applies the off command", () => {
    const host = createHost();
    const controller = new AutoContinueController(host);

    controller.applyCommand("on", createContext());
    controller.applyCommand("off", createContext());
    vi.advanceTimersByTime(60_000);

    expect(controller.isEnabled).toBe(false);
    expect(host.sendMessage).not.toHaveBeenCalled();
  });

  it("applies a timeout command without enabling the controller", () => {
    const controller = new AutoContinueController(createHost());

    controller.applyCommand("7", createContext());

    expect(controller.timeoutMs).toBe(7_000);
    expect(controller.isEnabled).toBe(false);
  });

  it("toggles the controller on consecutive toggle commands", () => {
    const controller = new AutoContinueController(createHost());

    controller.applyCommand("", createContext());
    expect(controller.isEnabled).toBe(true);

    controller.applyCommand("", createContext());
    expect(controller.isEnabled).toBe(false);
  });

  it("only notifies the UI when the context has one", () => {
    const controller = new AutoContinueController(createHost());
    const withUi = createContext({ hasUI: true });
    const withoutUi = createContext({ hasUI: false });

    controller.enable(withUi);
    controller.enable(withoutUi);

    expect(withUi.ui.notify).toHaveBeenCalledTimes(1);
    expect(withoutUi.ui.notify).not.toHaveBeenCalled();
  });

  it("uses the configured timeout for the notification", () => {
    const controller = new AutoContinueController(createHost(), { idleTimeoutMs: 5_000 });
    const context = createContext({ hasUI: true });

    controller.enable(context);

    expect(context.ui.notify).toHaveBeenCalledWith("Auto-continue đã BẬT - 5s timeout", "info");
  });
});
