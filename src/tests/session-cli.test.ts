import { describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseCliArgs } from "../cli/args.js";
import { type CliDependencies, type SessionOperations, runCli } from "../cli/run.js";
import { mergeTags, normalizeTags, readSessionTags, TAG_ENTRY_TYPE } from "../cli/session-mutations.js";
import { createSession, renameSession, switchSession, tagSession } from "../cli/session-operations.js";
import { findSession, listSessions } from "../cli/session-store.js";

function createDeps(overrides: Partial<CliDependencies> = {}): { deps: CliDependencies; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const deps: CliDependencies = {
    write: (text) => out.push(text),
    writeError: (text) => err.push(text),
    version: "0.0.12",
    projectSessionRoot: "/tmp/does-not-exist",
    globalSessionRoot: "/tmp/does-not-exist",
    runAgent: async () => 0,
    ...overrides,
  };
  return { deps, out, err };
}

function fakeOperations(): SessionOperations {
  return {
    create: async (options) => ({ id: "created-id", filePath: `/tmp/${options.name ?? "session"}.jsonl`, tags: options.tags ?? [] }),
    rename: async (_filePath, name) => ({ id: "renamed-id", filePath: "/tmp/session.jsonl", tags: [name] }),
    tag: async (options) => ({ id: "tagged-id", filePath: options.filePath, tags: options.tags }),
    switch: async (filePath) => ({ id: "switched-id", filePath, tags: [] }),
  };
}

function sessionDir(): string {
  return mkdtempSync(join(tmpdir(), "jf-session-cli-"));
}

function writeSession(root: string, id: string, name?: string): string {
  mkdirSync(root, { recursive: true });
  const filePath = join(root, `${id}.jsonl`);
  const lines = [
    JSON.stringify({ type: "session", version: 3, id, timestamp: new Date().toISOString(), cwd: root }),
  ];
  if (name) {
    lines.push(JSON.stringify({ type: "session_info", id: `${id}-info`, parentId: id, timestamp: new Date().toISOString(), name }));
  }
  writeFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
  return filePath;
}

describe("session command parsing", () => {
  it("accepts the new session actions", async () => {
    for (const action of ["create", "switch", "rename", "tag"]) {
      const command = await parseCliArgs(["session", action]);
      expect(command).toEqual({ kind: "session", action, args: [] });
    }
  });

  it("rejects an unknown session action", async () => {
    const command = await parseCliArgs(["session", "explode"]);
    expect(command.kind).toBe("error");
  });
});

describe("session command dispatch", () => {
  it("creates a session", async () => {
    const { deps, out } = createDeps({ sessionOperations: async () => fakeOperations() });

    const exitCode = await runCli(["session", "create", "--name", "demo", "--tag", "work"], deps);

    expect(exitCode).toBe(0);
    expect(out.join("\n")).toContain("Created session created-id");
    expect(out.join("\n")).toContain("tags:      work");
  });

  it("reports an unknown session for rename, tag and switch", async () => {
    const { deps, err } = createDeps({ sessionOperations: async () => fakeOperations() });

    for (const argv of [
      ["session", "rename", "missing-id", "name"],
      ["session", "tag", "missing-id", "tag"],
      ["session", "switch", "missing-id"],
    ]) {
      const exitCode = await runCli(argv, deps);
      expect(exitCode).toBe(1);
      expect(err.join("\n")).toContain("No session matching");
    }
  });

  it("requires the mandatory arguments", async () => {
    const { deps, err } = createDeps({ sessionOperations: async () => fakeOperations() });

    expect(await runCli(["session", "rename"], deps)).toBe(1);
    expect(await runCli(["session", "tag", "some-id"], deps)).toBe(1);
    expect(await runCli(["session", "switch"], deps)).toBe(1);
    expect(err.join("\n")).toContain("requires a session id");
  });

  it("renames, tags and switches an existing session", async () => {
    const root = sessionDir();
    const filePath = writeSession(root, "abc-123", "old name");
    const { deps, out } = createDeps({
      projectSessionRoot: root,
      sessionOperations: async () => fakeOperations(),
    });

    expect(await runCli(["session", "rename", "abc-123", "new name"], deps)).toBe(0);
    expect(await runCli(["session", "tag", "abc-123", "urgent"], deps)).toBe(0);
    expect(await runCli(["session", "switch", "abc-123"], deps)).toBe(0);

    const output = out.join("\n");
    expect(output).toContain("Renamed session renamed-id to 'new name'");
    expect(output).toContain("Tags for session tagged-id: urgent");
    expect(output).toContain("Switched to session switched-id");
    expect(existsSyncSafe(filePath)).toBe(true);
  });

  it("fails clearly when the operations are unavailable", async () => {
    const { deps, err } = createDeps();

    expect(await runCli(["session", "create"], deps)).toBe(1);
    expect(err.join("\n")).toContain("unavailable in this build");
  });
});

describe("session tag helpers", () => {
  it("normalises and de-duplicates tags", () => {
    expect(normalizeTags([" a ", "a", "", "b"])).toEqual(["a", "b"]);
  });

  it("merges and removes tags", () => {
    expect(mergeTags(["a"], ["b"], false)).toEqual(["a", "b"]);
    expect(mergeTags(["a", "b"], ["b"], true)).toEqual(["a"]);
  });

  it("reads persisted tags from a session file", () => {
    const root = sessionDir();
    const filePath = join(root, "tagged.jsonl");
    writeFileSync(
      filePath,
      `${JSON.stringify({ type: "session", id: "tagged" })}\n${JSON.stringify({
        type: "custom",
        customType: TAG_ENTRY_TYPE,
        data: { tags: ["one", "two"] },
      })}\n`,
      "utf8",
    );

    expect(readSessionTags(filePath)).toEqual(["one", "two"]);
    expect(readSessionTags(join(root, "missing.jsonl"))).toEqual([]);
  });
});

describe("session operations against the real SDK", () => {
  it("creates, renames, tags and switches a session", async () => {
    const root = sessionDir();
    const created = await createSession({ cwd: root, sessionDir: root, name: "first" });

    expect(created.id).toBeTruthy();
    expect(existsSyncSafe(created.filePath)).toBe(true);

    expect(readSessionTags(created.filePath)).toEqual([]);
    const listed = listSessions([root]);
    expect(listed.find((session) => session.id === created.id)?.name).toBe("first");

    const renamed = await renameSession(created.filePath, "second");
    expect(renamed.filePath).toBe(created.filePath);
    expect(listSessions([root]).find((session) => session.id === created.id)?.name).toBe("second");

    const tagged = await tagSession({ filePath: created.filePath, tags: ["alpha", "beta"] });
    expect(tagged.tags).toEqual(["alpha", "beta"]);

    const removed = await tagSession({ filePath: created.filePath, tags: ["alpha"], remove: true });
    expect(removed.tags).toEqual(["beta"]);

    const switched = await switchSession(created.filePath);
    expect(switched.filePath).toBe(created.filePath);

    const sessions = listSessions([root]);
    expect(sessions.some((session) => session.id === created.id)).toBe(true);
    expect(findSession([root], created.id)?.filePath).toBe(created.filePath);
  });

  it("rejects an empty session name", async () => {
    const root = sessionDir();
    const created = await createSession({ cwd: root, sessionDir: root });
    await expect(renameSession(created.filePath, "   ")).rejects.toThrow(/must not be empty/);
  });

  it("reports a missing session file", async () => {
    const root = sessionDir();
    await expect(tagSession({ filePath: join(root, "missing.jsonl"), tags: ["x"] })).rejects.toThrow(/not found/);
    await expect(switchSession(join(root, "missing.jsonl"))).rejects.toThrow(/not found/);
  });
});

function existsSyncSafe(path: string): boolean {
  return existsSync(path);
}
