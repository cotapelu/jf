#!/usr/bin/env node
/**
 * State machine behind the `/gnpi` command.
 *
 * The controller owns the enabled flag, the idle timeout and the pending
 * timer. It has no dependency on the Pi API surface, so every transition can
 * be exercised in isolation.
 */

export const DEFAULT_IDLE_TIMEOUT_MS = 30_000;

export interface AutoContinueHost {
  sendMessage(
    message: { customType: string; content: string; display: boolean },
    options: { triggerTurn: boolean; deliverAs: "followUp" | "steer" | "nextTurn" },
  ): void;
}

export interface AutoContinueUi {
  notify(message: string, level?: "info" | "error" | "warning"): void;
}

export interface AutoContinueContext {
  hasUI: boolean;
  isIdle(): boolean;
  ui: AutoContinueUi;
}

export interface AutoContinueControllerOptions {
  idleTimeoutMs?: number;
  getMessage?: () => string;
}

/** Parsed `/gnpi` argument. */
export type AutoContinueCommand = "on" | "off" | "timeout" | "toggle";

/** Extract the first (lower cased) token of a command argument. */
function firstToken(args: string): string {
  if (typeof args !== "string") return "";
  const trimmed = args.trim();
  if (trimmed.length === 0) return "";
  return (trimmed.split(/\s+/)[0] ?? "").toLowerCase();
}

/** Parse a positive timeout in seconds, or `undefined` when the token is not one. */
function parseTimeoutSeconds(token: string): number | undefined {
  const seconds = Number.parseInt(token, 10);
  if (Number.isNaN(seconds) || seconds <= 0) return undefined;
  return seconds;
}

export function parseAutoContinueCommand(args: string): {
  command: AutoContinueCommand;
  timeoutSeconds?: number;
} {
  const token = firstToken(args);
  if (token === "off" || token === "0") return { command: "off" };
  if (token === "on" || token === "1") return { command: "on" };

  const timeoutSeconds = parseTimeoutSeconds(token);
  if (timeoutSeconds === undefined) return { command: "toggle" };
  return { command: "timeout", timeoutSeconds };
}

export class AutoContinueController {
  private enabled = false;
  private idleTimeoutMs: number;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly getMessage: () => string;

  constructor(
    private readonly host: AutoContinueHost,
    options: AutoContinueControllerOptions = {},
  ) {
    this.idleTimeoutMs = options.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
    this.getMessage = options.getMessage ?? (() => "");
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get timeoutMs(): number {
    return this.idleTimeoutMs;
  }

  /** Enable auto-continue and arm the timer when the session is already idle. */
  enable(ctx: AutoContinueContext): void {
    this.enabled = true;
    this.notify(ctx, `Auto-continue đã BẬT - ${this.idleTimeoutMs / 1000}s timeout`);
    if (ctx.isIdle()) this.startIdleTimer();
  }

  /** Disable auto-continue and cancel the pending timer. */
  disable(ctx: AutoContinueContext): void {
    this.enabled = false;
    this.clearIdleTimer();
    this.notify(ctx, "Auto-continue đã TẮT");
  }

  /** Change the idle timeout without changing the enabled state. */
  setTimeoutSeconds(timeoutSeconds: number, ctx: AutoContinueContext): void {
    this.idleTimeoutMs = timeoutSeconds * 1000;
    this.notify(ctx, `Auto-continue timeout set to ${timeoutSeconds} giây`);
  }

  /** Flip the enabled state and report the new state. */
  toggle(ctx: AutoContinueContext): void {
    if (this.enabled) {
      this.disable(ctx);
      return;
    }
    this.enabled = true;
    this.notify(ctx, `Auto-continue đã BẬT - timeout=${this.idleTimeoutMs / 1000}s`);
    if (ctx.isIdle()) this.startIdleTimer();
  }

  /** Apply a parsed `/gnpi` argument. */
  applyCommand(args: string, ctx: AutoContinueContext): void {
    const { command, timeoutSeconds } = parseAutoContinueCommand(args);
    if (command === "off") {
      this.disable(ctx);
      return;
    }
    if (command === "on") {
      this.enable(ctx);
      return;
    }
    if (command === "timeout" && timeoutSeconds !== undefined) {
      this.setTimeoutSeconds(timeoutSeconds, ctx);
      return;
    }
    this.toggle(ctx);
  }

  /** Arm the idle timer after an agent turn or a compaction. */
  handleIdleSignal(): void {
    if (!this.enabled) return;
    this.startIdleTimer();
  }

  /** Cancel the pending timer when the session shuts down. */
  handleShutdown(): void {
    this.clearIdleTimer();
  }

  private startIdleTimer(): void {
    if (!this.enabled || this.idleTimer) return;
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (!this.enabled) return;
      this.host.sendMessage(
        { customType: "auto-continue", content: this.getMessage(), display: false },
        { triggerTurn: true, deliverAs: "followUp" },
      );
    }, this.idleTimeoutMs);
  }

  private clearIdleTimer(): void {
    if (!this.idleTimer) return;
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private notify(ctx: AutoContinueContext, message: string): void {
    if (!ctx.hasUI) return;
    ctx.ui.notify(message, "info");
  }
}
