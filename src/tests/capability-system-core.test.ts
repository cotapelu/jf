import { describe, expect, it, beforeEach } from "vitest";
import {
  createRegistry,
  getCapabilityRegistry,
  resetCapabilityRegistry,
} from "../extensions/capability-system/registry.js";
import {
  extractMinimalParams,
  generateCapabilityGuidelines,
  getExampleValue,
} from "../extensions/capability-system/guideline-generator.js";
import {
  createCapabilityDiscoveryCapability,
  generateSlashCommands,
  getCapabilitiesSection,
  parseSlashCommand,
} from "../extensions/capability-system/prompt-integration.js";
import {
  CapabilityResultRenderComponent,
  rebuildCapabilityRenderComponent,
} from "../extensions/capability-system/capability-renderer.js";
import { buildCommand, render } from "../extensions/tools/bash-actions/glob-action.js";
import type { Capability } from "../extensions/capability-system/types.js";

/** A capability with the minimum shape the registry needs. */
function capability(overrides: Partial<Capability> = {}): Capability {
  return {
    id: "git.status",
    name: "Git Status",
    description: "Show the working tree status",
    pluginId: "git",
    promptSnippet: "{ capability: 'git.status', params: {} }",
    promptGuidelines: [],
    parameters: { type: "object", properties: {}, required: [] } as any,
    tags: ["git", "vcs"],
    execute: async () => ({ content: [{ type: "text", text: "ok" }] }),
    ...overrides,
  } as Capability;
}

/** A theme that keeps the text but records the colours. */
function fakeTheme() {
  return {
    fg: (_color: string, text: string) => text,
    bold: (text: string) => text,
  };
}

describe("capability registry", () => {
  beforeEach(() => {
    resetCapabilityRegistry();
  });

  it("registers a capability and finds it by id", () => {
    const registry = createRegistry();
    registry.register(capability());

    expect(registry.has("git.status")).toBe(true);
    expect(registry.get("git.status")?.name).toBe("Git Status");
    expect(registry.listAll()).toHaveLength(1);
  });

  it("refuses a duplicate capability id", () => {
    const registry = createRegistry();
    registry.register(capability());

    expect(() => registry.register(capability())).toThrow(/already registered/i);
  });

  it("unregisters a capability and reports the result", () => {
    const registry = createRegistry();
    registry.register(capability());

    expect(registry.unregister("git.status")).toBe(true);
    expect(registry.unregister("git.status")).toBe(false);
    expect(registry.listAll()).toHaveLength(0);
  });

  it("lists the capabilities of a plugin and of a tag", () => {
    const registry = createRegistry();
    registry.register(capability());
    registry.register(capability({ id: "dev.test", name: "Test", pluginId: "dev", tags: ["dev"] }));

    expect(registry.listByPlugin("git")).toHaveLength(1);
    expect(registry.listByPlugin("unknown")).toHaveLength(0);
    expect(registry.listByTag("vcs")).toHaveLength(1);
    expect(registry.listByTag("unknown")).toHaveLength(0);
  });

  it("searches by name, id and description", () => {
    const registry = createRegistry();
    registry.register(capability());

    expect(registry.search("status")).toHaveLength(1);
    expect(registry.search("git.status")).toHaveLength(1);
    expect(registry.search("working tree")).toHaveLength(1);
    expect(registry.search("nothing-matches")).toHaveLength(0);
  });

  it("reports the registered capability ids", () => {
    const registry = createRegistry();
    registry.register(capability());

    expect(registry.getCapabilityIds()).toEqual(["git.status"]);
  });

  it("counts the capabilities per plugin and per tag", () => {
    const registry = createRegistry();
    registry.register(capability());
    registry.register(capability({ id: "dev.test", name: "Test", pluginId: "dev", tags: ["dev"] }));

    const stats = registry.getStats();

    expect(stats.total).toBe(2);
    expect(stats.byPlugin.git).toBe(1);
    expect(stats.byTag.git).toBe(1);
  });

  it("builds a system prompt section", () => {
    const registry = createRegistry();
    registry.register(capability());

    const section = registry.getSystemPromptSection({});

    expect(section).toContain("git.status");
  });

  it("uses the global registry instance", () => {
    const registry = getCapabilityRegistry();
    registry.register(capability({ id: "global.one" }));

    expect(getCapabilityRegistry().has("global.one")).toBe(true);
  });
});

describe("guideline generator", () => {
  const schema = {
    type: "object",
    properties: {
      path: { type: "string", description: "The path to read" },
      count: { type: "number", description: "How many lines" },
      flag: { type: "boolean", description: "Whether to flag" },
    },
    required: ["path"],
  };

  it("documents the parameters and the required fields", () => {
    const guidelines = generateCapabilityGuidelines("fs.read", schema);

    expect(guidelines.join("\n")).toContain("path");
    expect(guidelines.join("\n")).toContain("Required");
  });

  it("keeps the custom guidelines first", () => {
    const guidelines = generateCapabilityGuidelines("fs.read", schema, undefined, ["Custom rule"]);

    expect(guidelines[0]).toBe("Custom rule");
  });

  it("documents the return schema when there is one", () => {
    const guidelines = generateCapabilityGuidelines(
      "fs.read",
      schema,
      { type: "object", properties: { content: { type: "string", description: "The content" } } },
    );

    expect(guidelines.join("\n")).toContain("Returns");
  });

  it("extracts the minimal parameters of a schema", () => {
    const params = extractMinimalParams(schema);

    expect(params.path).toBeDefined();
  });

  it("builds an example value per type", () => {
    expect(typeof getExampleValue({ type: "string", description: "a name" })).toBe("string");
    expect(typeof getExampleValue({ type: "number", description: "a count" })).toBe("number");
    expect(typeof getExampleValue({ type: "boolean", description: "a flag" })).toBe("boolean");
    expect(Array.isArray(getExampleValue({ type: "array", description: "items" }))).toBe(true);
  });
});

describe("prompt integration", () => {
  beforeEach(() => {
    resetCapabilityRegistry();
  });

  it("lists the capabilities in the prompt section", () => {
    getCapabilityRegistry().register(capability());

    const section = getCapabilitiesSection();

    expect(section).toContain("git.status");
  });

  it("generates slash commands for every capability", () => {
    getCapabilityRegistry().register(capability());

    const commands = generateSlashCommands("name");

    expect(commands.length).toBeGreaterThan(0);
    expect(commands[0].capabilityId).toBe("git.status");
  });

  it("parses a slash command into a registered capability id", () => {
    getCapabilityRegistry().register(capability());

    expect(parseSlashCommand("/git status")).toBe("git.status");
    expect(parseSlashCommand("/git.status")).toBe("git.status");
    expect(parseSlashCommand("git status")).toBeNull();
    expect(parseSlashCommand("/unknown")).toBeNull();
    expect(parseSlashCommand("")).toBeNull();
  });

  it("creates a discovery capability that lists the capabilities", async () => {
    getCapabilityRegistry().register(capability());
    const discovery = createCapabilityDiscoveryCapability();

    const result = await discovery.execute("call-1", { tag: "vcs" }, undefined, undefined, {} as any);

    expect(result.content?.[0]?.text || "").toContain("git.status");
  });
});

describe("capability result renderer", () => {
  it("renders the text content of a result", () => {
    const component = new CapabilityResultRenderComponent();

    rebuildCapabilityRenderComponent(
      component,
      { content: [{ type: "text", text: "hello" }] },
      { expanded: true },
      fakeTheme(),
      undefined,
      undefined,
    );

    expect(component.children.length).toBeGreaterThan(0);
  });

  it("renders the elapsed time when the start time is known", () => {
    const component = new CapabilityResultRenderComponent();

    rebuildCapabilityRenderComponent(
      component,
      { content: [{ type: "text", text: "hello" }] },
      { expanded: false, isPartial: true },
      fakeTheme(),
      Date.now() - 1500,
      undefined,
    );

    expect(component.children.length).toBeGreaterThan(0);
  });

  it("ignores a result without content", () => {
    const component = new CapabilityResultRenderComponent();

    rebuildCapabilityRenderComponent(component, {}, { expanded: true }, fakeTheme(), undefined, undefined);

    expect(component.children.length).toBe(0);
  });
});

describe("glob action", () => {
  it("builds a globstar command", () => {
    const command = buildCommand({ pattern: "**/*.ts" });

    expect(command).toContain("globstar");
    expect(command).toContain("**/*.ts");
  });

  it("uses the given base path", () => {
    const command = buildCommand({ pattern: "*.json", path: "fixtures" });

    expect(command).toContain("fixtures");
  });

  it("renders an empty result", () => {
    const component = render({ stdout: "" }, fakeTheme());

    expect(component).toBeDefined();
  });

  it("renders the found files", () => {
    const component = render({ stdout: "a.ts\nb.ts" }, fakeTheme());

    expect(component).toBeDefined();
  });
});
