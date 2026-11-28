import { describe, expect, it, vi, beforeEach } from "vitest";

const sdkMocks = vi.hoisted(() => ({
  createAgentSessionServices: vi.fn(),
  createAgentSessionFromServices: vi.fn(),
  createAgentSessionRuntime: vi.fn(),
  getAgentDir: vi.fn(() => "/tmp/agent-dir"),
  SessionManager: {
    open: vi.fn(() => ({ kind: "opened" })),
    continueRecent: vi.fn(() => ({ kind: "continued" })),
    create: vi.fn(() => ({ kind: "created" })),
  },
  InteractiveMode: class {
    run = vi.fn(async () => {});
  },
}));

const profileMocks = vi.hoisted(() => ({
  detectProjectProfile: vi.fn(),
  writeProjectProfile: vi.fn(),
}));

const addonMocks = vi.hoisted(() => ({
  registerAllAddon: vi.fn(() => ({ tools: [], extensions: [] })),
}));

vi.mock("@earendil-works/pi-coding-agent", () => sdkMocks);
vi.mock("../project-profile.js", () => profileMocks);
vi.mock("../index.js", () => addonMocks);

import { createRuntimeFactory, createRuntime } from "../main.js";

/** A successful result of the SDK session creation. */
function sdkResult(session: unknown = { id: "session-1" }) {
  return {
    session,
    extensionsResult: { extensions: [] },
    modelFallbackMessage: undefined,
  };
}

/** A result of the SDK session creation without a session. */
function sdkResultWithoutSession() {
  return {
    session: undefined,
    extensionsResult: { extensions: [] },
    modelFallbackMessage: undefined,
  };
}

describe("runtime factory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profileMocks.detectProjectProfile.mockResolvedValue({
      size: "medium",
      risk: "high",
      deployment: "cloud",
      team: "small",
    });
    profileMocks.writeProjectProfile.mockResolvedValue(undefined);
    sdkMocks.createAgentSessionServices.mockResolvedValue({ diagnostics: [] });
    sdkMocks.createAgentSessionFromServices.mockResolvedValue(sdkResult());
    sdkMocks.createAgentSessionRuntime.mockResolvedValue({ session: { id: "runtime" } });
  });

  it("detects the project profile and writes it", async () => {
    const factory = createRuntimeFactory();

    await factory({ cwd: "/tmp/project" } as any);

    expect(profileMocks.detectProjectProfile).toHaveBeenCalledWith("/tmp/project");
    expect(profileMocks.writeProjectProfile).toHaveBeenCalledTimes(1);
  });

  it("continues when the profile detection fails", async () => {
    profileMocks.detectProjectProfile.mockRejectedValue(new Error("scan failed"));
    const factory = createRuntimeFactory();

    const runtime = await factory({ cwd: "/tmp/project" } as any);

    expect(runtime.session).toBeDefined();
    expect(sdkMocks.createAgentSessionServices).toHaveBeenCalledTimes(1);
  });

  it("passes the addon tools and extensions to the services", async () => {
    addonMocks.registerAllAddon.mockReturnValue({
      tools: [{ name: "custom-tool" }],
      extensions: [{ name: "custom-extension" }],
    });
    const factory = createRuntimeFactory();

    await factory({ cwd: "/tmp/project" } as any);

    const [options] = sdkMocks.createAgentSessionServices.mock.calls[0];
    expect(options.cwd).toBe("/tmp/project");
    expect(options.resourceLoaderOptions.extensionFactories).toHaveLength(1);
  });

  it("forwards the custom tools to the session creation", async () => {
    addonMocks.registerAllAddon.mockReturnValue({
      tools: [{ name: "custom-tool" }],
      extensions: [],
    });
    const factory = createRuntimeFactory();

    await factory({ cwd: "/tmp/project" } as any);

    const [options] = sdkMocks.createAgentSessionFromServices.mock.calls[0];
    expect(options.customTools).toEqual([{ name: "custom-tool" }]);
  });

  it("rejects a result without a session", async () => {
    sdkMocks.createAgentSessionFromServices.mockResolvedValue(sdkResultWithoutSession());
    const factory = createRuntimeFactory();

    await expect(factory({ cwd: "/tmp/project" } as any)).rejects.toThrow(/missing session/);
  });

  it("returns the diagnostics of the services", async () => {
    sdkMocks.createAgentSessionServices.mockResolvedValue({
      diagnostics: [{ message: "a diagnostic" }],
    });
    const factory = createRuntimeFactory();

    const runtime = await factory({ cwd: "/tmp/project" } as any);

    expect(runtime.diagnostics).toHaveLength(1);
  });
});

describe("createRuntime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profileMocks.detectProjectProfile.mockResolvedValue({
      size: "small",
      risk: "low",
      deployment: "cloud",
      team: "solo",
    });
    profileMocks.writeProjectProfile.mockResolvedValue(undefined);
    sdkMocks.createAgentSessionServices.mockResolvedValue({ diagnostics: [] });
    sdkMocks.createAgentSessionFromServices.mockResolvedValue(sdkResult());
    sdkMocks.createAgentSessionRuntime.mockResolvedValue({ session: { id: "runtime" } });
  });

  it("creates a new session manager for a fresh session", async () => {
    await createRuntime({ cwd: "/tmp/project" });

    expect(sdkMocks.SessionManager.create).toHaveBeenCalledWith("/tmp/project");
    expect(sdkMocks.SessionManager.open).not.toHaveBeenCalled();
  });

  it("opens the requested session file", async () => {
    await createRuntime({ cwd: "/tmp/project", sessionFile: "/tmp/session.jsonl" });

    expect(sdkMocks.SessionManager.open).toHaveBeenCalledWith("/tmp/session.jsonl");
  });

  it("continues the most recent session when asked to resume", async () => {
    await createRuntime({ cwd: "/tmp/project", resume: true });

    expect(sdkMocks.SessionManager.continueRecent).toHaveBeenCalledWith("/tmp/project");
  });

  it("uses the agent directory of the SDK", async () => {
    await createRuntime({ cwd: "/tmp/project" });

    const [, options] = sdkMocks.createAgentSessionRuntime.mock.calls[0];
    expect(options.agentDir).toBe("/tmp/agent-dir");
  });
});
