#!/usr/bin/env node
/**
 * Startup regression tests for the CLI (Cycle 166).
 *
 * Importing the Pi SDK costs about two seconds, because it pulls in the whole
 * provider, TUI and tool graph. The CLI must not pay that price for the
 * commands that do not need it: `--help`, `--version` and the session queries.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

const { sdkFactory } = vi.hoisted(() => ({
  sdkFactory: vi.fn(() => ({
    getAgentDir: () => "/tmp/agent",
    InteractiveMode: class {},
    runPrintMode: vi.fn(),
  })),
}));

vi.mock("@earendil-works/pi-coding-agent", () => sdkFactory());

import { createDefaultDependencies } from "../cli/dependencies.js";
import { runCli } from "../cli/run.js";
import { agentDir, expandTildePath, AGENT_DIR_ENV } from "../cli/agent-dir.js";

describe("cli startup", () => {
  beforeEach(() => {
    sdkFactory.mockClear();
  });

  it("does not load the sdk for --help", async () => {
    const deps = createDefaultDependencies();

    const exitCode = await runCli(["--help"], deps);

    expect(exitCode).toBe(0);
    expect(sdkFactory).not.toHaveBeenCalled();
  });

  it("does not load the sdk for --version", async () => {
    const deps = createDefaultDependencies();

    const exitCode = await runCli(["--version"], deps);

    expect(exitCode).toBe(0);
    expect(sdkFactory).not.toHaveBeenCalled();
  });

  it("does not load the sdk for a session query", async () => {
    const deps = createDefaultDependencies();

    const exitCode = await runCli(["session", "list"], deps);

    expect(exitCode).toBe(0);
    expect(sdkFactory).not.toHaveBeenCalled();
  });

  it("loads the sdk only for the commands that need the agent runtime", async () => {
    const deps = createDefaultDependencies();
    deps.runAgent = async () => 0;

    await runCli(["explain", "this", "repo"], deps);

    expect(sdkFactory).toHaveBeenCalledTimes(1);
  });
});

describe("agent directory mirror", () => {
  const original = process.env[AGENT_DIR_ENV];

  afterEachRestore(original);

  it("expands a leading tilde", () => {
    expect(expandTildePath("~")).toBe(process.env.HOME ?? expandTildePath("~"));
    expect(expandTildePath("~/agent")).toContain("agent");
    expect(expandTildePath("/absolute/path")).toBe("/absolute/path");
  });

  it("matches the sdk without an override", async () => {
    delete process.env[AGENT_DIR_ENV];
    const { getAgentDir } = await vi.importActual<
      typeof import("@earendil-works/pi-coding-agent")
    >("@earendil-works/pi-coding-agent");

    expect(agentDir()).toBe(getAgentDir());
  });

  it("matches the sdk with an absolute override", async () => {
    process.env[AGENT_DIR_ENV] = "/tmp/custom-agent";
    const { getAgentDir } = await vi.importActual<
      typeof import("@earendil-works/pi-coding-agent")
    >("@earendil-works/pi-coding-agent");

    expect(agentDir()).toBe(getAgentDir());
  });

  it("matches the sdk with a tilde override", async () => {
    process.env[AGENT_DIR_ENV] = "~/tilde-agent";
    const { getAgentDir } = await vi.importActual<
      typeof import("@earendil-works/pi-coding-agent")
    >("@earendil-works/pi-coding-agent");

    expect(agentDir()).toBe(getAgentDir());
  });
});

/** Restore the agent directory environment variable after a test. */
function afterEachRestore(value: string | undefined): void {
  if (value === undefined) delete process.env[AGENT_DIR_ENV];
  else process.env[AGENT_DIR_ENV] = value;
}
