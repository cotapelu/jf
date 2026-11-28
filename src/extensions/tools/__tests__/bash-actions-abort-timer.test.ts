#!/usr/bin/env node
/**
 * Regression tests for the abort timer of the bash action executor (Cycle 164).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BashActionExecutor } from '../bash-actions.js';
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";

vi.mock("@earendil-works/pi-coding-agent", () => ({
  createBashToolDefinition: vi.fn(() => ({
    name: "bash",
    execute: vi.fn()
  }))
}));

vi.mock("@earendil-works/pi-tui", () => ({
  Text: class Text { constructor(public content: string) {} }
}));

import { createBashToolDefinition } from "@earendil-works/pi-coding-agent";

/** A context for the executor. */
function createMockContext(): ExtensionContext {
  return { cwd: process.cwd(), session: { id: 'test' }, config: {}, logger: {} } as any;
}

/** An executor with one registered action. */
function createExecutor(mockExecute: any): BashActionExecutor {
  (createBashToolDefinition as any).mockReturnValue({ execute: mockExecute });
  const executor = new BashActionExecutor(createMockContext(), {
    cacheSize: 3,
    cacheDefaultTTL: 1000,
  });
  executor.registerAction({
    name: 'cmd',
    description: 'Cmd',
    schema: null,
    buildCommand: () => 'echo hello',
  });
  return executor;
}

describe('bash action executor abort timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('clears the abort timer when the command succeeds', async () => {
    const mockExecute = vi.fn().mockResolvedValue({
      isError: false,
      content: [{ type: 'text', text: 'output' }],
      details: { code: 0, stderr: '' },
    });
    const executor = createExecutor(mockExecute);
    const controller = new AbortController();
    const abortSpy = vi.fn();
    controller.signal.addEventListener('abort', abortSpy);

    await executor.execute('cmd', {}, controller.signal);

    vi.advanceTimersByTime(60_000);

    expect(abortSpy).not.toHaveBeenCalled();
  });

  it('clears the abort timer when the command rejects', async () => {
    const mockExecute = vi.fn().mockRejectedValue(new Error('command failed'));
    const executor = createExecutor(mockExecute);
    const controller = new AbortController();
    const abortSpy = vi.fn();
    controller.signal.addEventListener('abort', abortSpy);

    await expect(executor.execute('cmd', {}, controller.signal)).rejects.toThrow('command failed');

    vi.advanceTimersByTime(60_000);

    expect(abortSpy).not.toHaveBeenCalled();
  });

  it('aborts the command that runs past its timeout', async () => {
    const mockExecute = vi.fn().mockImplementation(
      async (_id: string, _params: any, signal: AbortSignal | undefined) => {
        await new Promise((resolve) => setTimeout(resolve, 60_000));
        return {
          isError: false,
          content: [{ type: 'text', text: 'late' }],
          details: { code: 0, stderr: '' },
        };
      }
    );
    const executor = createExecutor(mockExecute);
    const controller = new AbortController();
    const abortSpy = vi.fn();
    controller.signal.addEventListener('abort', abortSpy);

    const pending = executor.execute('cmd', {}, controller.signal);
    await vi.advanceTimersByTimeAsync(30_001);

    expect(abortSpy).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(30_001);
    await pending.catch(() => undefined);
  });
});
