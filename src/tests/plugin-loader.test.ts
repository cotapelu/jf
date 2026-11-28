import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  PluginLoader,
  createPluginLoader,
  getGlobalLoader,
  setGlobalLoader,
} from "../extensions/capability-system/plugin-loader.js";
import { getCapabilityRegistry, resetCapabilityRegistry } from "../extensions/capability-system/registry.js";

/** A minimal valid manifest for a plugin folder. */
function manifest(overrides: Record<string, unknown> = {}) {
  return {
    id: "demo",
    name: "Demo Plugin",
    description: "A demo plugin for the tests",
    version: "1.0.0",
    tags: ["demo"],
    capabilities: [
      {
        id: "ping",
        name: "Ping",
        description: "Answer with pong",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        execute: "capabilities/ping.js",
        renderer: null,
        promptGuidelines: [],
        dependencies: [],
      },
    ],
    ...overrides,
  };
}

/** Write a plugin folder with a manifest and an execute module. */
function writePlugin(
  root: string,
  folder: string,
  manifestValue: Record<string, unknown>,
  executeSource = "export async function execute() { return { content: [{ type: 'text', text: 'pong' }] }; }",
): string {
  const pluginPath = join(root, folder);
  mkdirSync(join(pluginPath, "capabilities"), { recursive: true });
  writeFileSync(join(pluginPath, "manifest.json"), JSON.stringify(manifestValue), "utf-8");
  writeFileSync(join(pluginPath, "capabilities", "ping.js"), executeSource, "utf-8");
  return pluginPath;
}

describe("plugin loader", () => {
  let root: string;

  beforeEach(() => {
    resetCapabilityRegistry();
    root = mkdtempSync(join(tmpdir(), "jf-plugin-loader-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    resetCapabilityRegistry();
  });

  it("loads a plugin and registers its capability", async () => {
    writePlugin(root, "demo", manifest());
    const loader = createPluginLoader({ pluginsDir: root });

    const stats = await loader.loadAll();

    expect(stats.totalPlugins).toBe(1);
    expect(stats.totalCapabilities).toBe(1);
    expect(getCapabilityRegistry().has("demo.ping")).toBe(true);
  });

  it("exposes the loaded plugins and their statistics", async () => {
    writePlugin(root, "demo", manifest());
    const loader = createPluginLoader({ pluginsDir: root });
    await loader.loadAll();

    const plugins = loader.getLoadedPlugins();

    expect(plugins).toHaveLength(1);
    expect(plugins[0].manifest.id).toBe("demo");
    expect(loader.getStats().totalPlugins).toBe(1);
  });

  it("loads a single plugin by folder name", async () => {
    writePlugin(root, "demo", manifest());
    const loader = createPluginLoader({ pluginsDir: root });

    const loaded = await loader.loadPlugin("demo");

    expect(loaded.manifest.id).toBe("demo");
    expect(loaded.capabilities).toHaveLength(1);
  });

  it("reports a missing manifest", async () => {
    mkdirSync(join(root, "empty"), { recursive: true });
    const loader = createPluginLoader({ pluginsDir: root });

    await expect(loader.loadPlugin("empty")).rejects.toThrow(/Missing manifest\.json/);
  });

  it("rejects a manifest without an id", async () => {
    writePlugin(root, "broken", manifest({ id: undefined }));
    const loader = createPluginLoader({ pluginsDir: root });

    await expect(loader.loadPlugin("broken")).rejects.toThrow(/Missing 'id'/);
  });

  it("rejects a manifest with an invalid plugin id", async () => {
    writePlugin(root, "broken", manifest({ id: "Not Valid" }));
    const loader = createPluginLoader({ pluginsDir: root });

    await expect(loader.loadPlugin("broken")).rejects.toThrow(/Invalid plugin ID/);
  });

  it("rejects a manifest without capabilities", async () => {
    writePlugin(root, "broken", manifest({ capabilities: [] }));
    const loader = createPluginLoader({ pluginsDir: root });

    await expect(loader.loadPlugin("broken")).rejects.toThrow(/At least one capability/);
  });

  it("reports a capability without an execute function", async () => {
    writePlugin(root, "broken", manifest(), "export const notExecute = 1;");
    const loader = createPluginLoader({ pluginsDir: root });

    await expect(loader.loadPlugin("broken")).rejects.toThrow(/Missing execute function/);
  });

  it("collects the errors of a broken plugin without failing the load", async () => {
    writePlugin(root, "demo", manifest());
    mkdirSync(join(root, "broken"), { recursive: true });
    writeFileSync(join(root, "broken", "manifest.json"), "{ not json", "utf-8");
    const loader = createPluginLoader({ pluginsDir: root });

    const stats = await loader.loadAll();

    expect(stats.totalPlugins).toBe(1);
    expect(stats.errors.length).toBeGreaterThan(0);
  });

  it("unloads every plugin and its capabilities", async () => {
    writePlugin(root, "demo", manifest());
    const loader = createPluginLoader({ pluginsDir: root });
    await loader.loadAll();

    loader.unloadAll();

    expect(loader.getStats().totalPlugins).toBe(0);
    expect(getCapabilityRegistry().has("demo.ping")).toBe(false);
  });

  it("keeps the global loader reference", () => {
    const loader = new PluginLoader({ pluginsDir: root });

    setGlobalLoader(loader);

    expect(getGlobalLoader()).toBe(loader);
  });
});
