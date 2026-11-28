import { describe, expect, it, beforeEach, afterEach } from "vitest";
import capabilitySystemExtension from "../extensions/capability-system/extension.js";
import { getCapabilityRegistry, resetCapabilityRegistry } from "../extensions/capability-system/registry.js";
import type { Capability } from "../extensions/capability-system/types.js";

/** A capability that can be registered in the global registry. */
function fakeCapability(overrides: Partial<Capability> = {}): Capability {
  return {
    id: "test.echo",
    name: "Echo",
    description: "Echoes the input",
    pluginId: "test",
    promptSnippet: "{ capability: 'test.echo', params: {} }",
    promptGuidelines: [],
    parameters: { type: "object", properties: {}, required: [] } as any,
    tags: ["test"],
    execute: async (_toolCallId: string, params: any) => ({
      content: [{ type: "text", text: `echo:${params?.value ?? ""}` }],
      isError: false,
    }),
    ...overrides,
  } as Capability;
}

/** A fake extension API that captures the registered tool and command. */
function fakeApi(options: { loadError?: Error; devMode?: boolean } = {}) {
  const tools: any[] = [];
  const commands: any[] = [];
  const loader = {
    loadAll: async () => {
      if (options.loadError) throw options.loadError;
      return { totalPlugins: 1, totalCapabilities: 1, errors: [] };
    },
    getStats: () => ({ totalPlugins: 1, totalCapabilities: 1 }),
    getLoadedPlugins: () => [{ manifest: { name: "Test", id: "test" }, capabilities: [fakeCapability()] }],
  };
  const api = {
    pluginLoader: loader,
    registerTool: (tool: any) => tools.push(tool),
    registerCommand: (_name: string, command: any) => commands.push(command),
    exec: async () => ({ code: 0, stdout: "", stderr: "" }),
  };
  return { api, tools, commands, loader };
}

describe("capability system extension", () => {
  beforeEach(() => {
    resetCapabilityRegistry();
  });

  afterEach(() => {
    resetCapabilityRegistry();
    delete process.env.PICLAW_DEV;
  });

  it("registers the capability router tool", async () => {
    const { api, tools } = fakeApi();

    await capabilitySystemExtension(api);

    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe("capability");
    expect(tools[0].parameters.required).toEqual(["capability", "params"]);
  });

  it("reports a missing capability parameter", async () => {
    const { api, tools } = fakeApi();
    await capabilitySystemExtension(api);

    const result = await tools[0].execute("call-1", {}, undefined, undefined, { cwd: "/tmp" });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Missing 'capability'");
  });

  it("reports an unknown capability with suggestions", async () => {
    const { api, tools } = fakeApi();
    const registry = getCapabilityRegistry();
    registry.register(fakeCapability());
    await capabilitySystemExtension(api);

    const result = await tools[0].execute(
      "call-2",
      { capability: "test.missing", params: {} },
      undefined,
      undefined,
      { cwd: "/tmp" },
    );

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Not found: test.missing");
    expect(result.details.error).toBe("not_found");
  });

  it("executes a registered capability and adds the capability id", async () => {
    const { api, tools } = fakeApi();
    const registry = getCapabilityRegistry();
    registry.register(fakeCapability());
    await capabilitySystemExtension(api);

    const result = await tools[0].execute(
      "call-3",
      { capability: "test.echo", params: { value: "hello" } },
      undefined,
      undefined,
      { cwd: "/tmp" },
    );

    expect(result.isError).toBe(false);
    expect(result.content[0].text).toBe("echo:hello");
    expect(result.details.capabilityId).toBe("test.echo");
  });

  it("maps a failing capability to an error result", async () => {
    const { api, tools } = fakeApi();
    const registry = getCapabilityRegistry();
    registry.register(
      fakeCapability({
        execute: async () => {
          throw new Error("capability exploded");
        },
      }),
    );
    await capabilitySystemExtension(api);

    const result = await tools[0].execute(
      "call-4",
      { capability: "test.echo", params: {} },
      undefined,
      undefined,
      { cwd: "/tmp" },
    );

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("capability exploded");
    expect(result.details.capabilityId).toBe("test.echo");
  });

  it("rethrows a plugin loading error", async () => {
    const { api } = fakeApi({ loadError: new Error("plugin boom") });

    await expect(capabilitySystemExtension(api)).rejects.toThrow("plugin boom");
  });

  it("registers the plugins command in development mode", async () => {
    process.env.PICLAW_DEV = "1";
    const { api, commands } = fakeApi();

    await capabilitySystemExtension(api);

    expect(commands).toHaveLength(1);
    expect(commands[0].description).toContain("List loaded plugins");
  });

  it("does not register the plugins command outside development mode", async () => {
    const { api, commands } = fakeApi();

    await capabilitySystemExtension(api);

    expect(commands).toHaveLength(0);
  });

  it("renders the call with the capability name", async () => {
    const { api, tools } = fakeApi();
    const registry = getCapabilityRegistry();
    registry.register(fakeCapability());
    await capabilitySystemExtension(api);

    const component = tools[0].renderCall(
      { capability: "test.echo", params: { value: "x" } },
      { fg: (_color: string, text: string) => text, bold: (text: string) => text },
      { state: {}, executionStarted: false },
    );

    expect(component).toBeDefined();
  });
});
