import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseCliArgs } from "../cli/args.js";
import { type CliDependencies, runCli } from "../cli/run.js";
import { deleteSession, findSession, listSessions, projectSessionRoot } from "../cli/session-store.js";

const SESSION_ID = "a1b2c3d4e5f6";

function sessionFile(id: string, name?: string): string {
  const header = {
    type: "session",
    version: 3,
    id,
    timestamp: "2026-11-27T10:00:00.000Z",
    cwd: "/tmp/project",
  };
  const info = {
    type: "session_info",
    id: "entry-1",
    parentId: null,
    timestamp: "2026-11-27T10:00:01.000Z",
    name,
  };
  return [JSON.stringify(header), name ? JSON.stringify(info) : ""].filter(Boolean).join("\n");
}

describe("cli argument parsing", () => {
  it("recognises help and version", async () => {
    await expect(parseCliArgs(["--help"])).resolves.toEqual({ kind: "help" });
    await expect(parseCliArgs(["--version"])).resolves.toEqual({ kind: "version" });
  });

  it("treats positional arguments as a prompt", async () => {
    const command = await parseCliArgs(["explain", "this", "repo"]);

    expect(command.kind).toBe("agent");
    if (command.kind === "agent") {
      expect(command.message).toBe("explain this repo");
      expect(command.options.print).toBe(false);
    }
  });

  it("supports print mode, json mode and resume flags", async () => {
    const print = await parseCliArgs(["--print", "hello"]);
    const json = await parseCliArgs(["--mode", "json", "hello"]);
    const resume = await parseCliArgs(["--continue"]);
    const session = await parseCliArgs(["--session", "abc"]);

    expect(print).toMatchObject({ kind: "agent", message: "hello", options: { print: true } });
    expect(json).toMatchObject({ kind: "agent", options: { json: true } });
    expect(resume).toMatchObject({ kind: "agent", options: { resume: true } });
    expect(session).toMatchObject({ kind: "agent", options: { session: "abc" } });
  });

  it("rejects unknown options and print without a message", async () => {
    await expect(parseCliArgs(["--bogus"])).resolves.toMatchObject({ kind: "error" });
    await expect(parseCliArgs(["--print"])).resolves.toMatchObject({ kind: "error" });
  });

  it("parses the session namespace", async () => {
    await expect(parseCliArgs(["session", "list"])).resolves.toEqual({ kind: "session", action: "list", args: [] });
    await expect(parseCliArgs(["session", "info", "abc"])).resolves.toEqual({
      kind: "session",
      action: "info",
      args: ["abc"],
    });
    await expect(parseCliArgs(["session"])).resolves.toEqual({ kind: "session", action: "help", args: [] });
    await expect(parseCliArgs(["session", "bogus"])).resolves.toMatchObject({ kind: "error" });
  });
});

describe("session store", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "jf-session-store-"));
    mkdirSync(join(root, "encoded-project"), { recursive: true });
    writeFileSync(join(root, "encoded-project", "20261127_abc.jsonl"), sessionFile(SESSION_ID, "Named"));
    writeFileSync(join(root, "encoded-project", "broken.jsonl"), "not json\n");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("lists sessions with their metadata", () => {
    const sessions = listSessions([root]);

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.id).toBe(SESSION_ID);
    expect(sessions[0]?.name).toBe("Named");
    expect(sessions[0]?.cwd).toBe("/tmp/project");
  });

  it("finds sessions by id and by unique prefix", () => {
    expect(findSession([root], SESSION_ID)?.id).toBe(SESSION_ID);
    expect(findSession([root], "a1b2")?.id).toBe(SESSION_ID);
    expect(findSession([root], "zzz")).toBeUndefined();
  });

  it("deletes an existing session only", () => {
    expect(deleteSession([root], SESSION_ID)).toBe(true);
    expect(deleteSession([root], SESSION_ID)).toBe(false);
    expect(listSessions([root])).toHaveLength(0);
  });

  it("encodes the project session directory like the SDK", () => {
    const encoded = projectSessionRoot("/agent", "/home/dev/project");

    expect(encoded).toBe("/agent/sessions/--home-dev-project--");
  });
});

describe("cli dispatch", () => {
  let root: string;
  let out: string[];
  let err: string[];
  let agentCalls: Array<{ message?: string; options: unknown }>;
  let deps: CliDependencies;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "jf-cli-dispatch-"));
    mkdirSync(join(root, "project"), { recursive: true });
    writeFileSync(join(root, "project", "session.jsonl"), sessionFile(SESSION_ID, "Named"));
    out = [];
    err = [];
    agentCalls = [];
    deps = {
      write: (text: string) => out.push(text),
      writeError: (text: string) => err.push(text),
      version: "1.2.3",
      projectSessionRoot: root,
      globalSessionRoot: root,
      runAgent: async (options, message) => {
        agentCalls.push({ message, options });
        return 0;
      },
    };
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("prints help and exits successfully", async () => {
    await expect(runCli(["--help"], deps)).resolves.toBe(0);
    expect(out.join("\n")).toContain("jf --help");
  });

  it("prints the version", async () => {
    await expect(runCli(["--version"], deps)).resolves.toBe(0);
    expect(out).toEqual(["1.2.3"]);
  });

  it("reports errors on stderr with a non-zero exit code", async () => {
    await expect(runCli(["--bogus"], deps)).resolves.toBe(1);
    expect(err.join("\n")).toContain("Unknown option");
  });

  it("lists sessions", async () => {
    await expect(runCli(["session", "list"], deps)).resolves.toBe(0);
    expect(out.join("\n")).toContain(SESSION_ID);
  });

  it("lists sessions of every project with --all", async () => {
    await expect(runCli(["session", "list", "--all"], deps)).resolves.toBe(0);
    expect(out.join("\n")).toContain(SESSION_ID);
  });

  it("prints the session help", async () => {
    await expect(runCli(["session", "help"], deps)).resolves.toBe(0);
    expect(out.join("\n")).toContain("jf session <command>");
  });

  it("shows session details", async () => {
    await expect(runCli(["session", "info", SESSION_ID], deps)).resolves.toBe(0);
    expect(out.join("\n")).toContain("Named");
  });

  it("requires an id for session info", async () => {
    await expect(runCli(["session", "info"], deps)).resolves.toBe(1);
    expect(err.join("\n")).toContain("requires a session id");
  });

  it("requires confirmation before deleting a session", async () => {
    await expect(runCli(["session", "delete", SESSION_ID], deps)).resolves.toBe(1);
    expect(err.join("\n")).toContain("--yes");
    expect(listSessions([root])).toHaveLength(1);
  });

  it("deletes a session when confirmed", async () => {
    await expect(runCli(["session", "delete", SESSION_ID, "--yes"], deps)).resolves.toBe(0);
    expect(listSessions([root])).toHaveLength(0);
  });

  it("reports a missing session", async () => {
    await expect(runCli(["session", "info", "missing"], deps)).resolves.toBe(1);
    expect(err.join("\n")).toContain("No session matching");
  });

  it("delegates agent execution with the parsed prompt", async () => {
    await expect(runCli(["--print", "do", "work"], deps)).resolves.toBe(0);
    expect(agentCalls).toHaveLength(1);
    expect(agentCalls[0]?.message).toBe("do work");
  });
});

describe("output stream guard", () => {
  it("treats EPIPE as a normal end of output", async () => {
    const { isBrokenPipeError, guardOutputStreams } = await import("../cli/output-guard.js");
    const stream = new EventEmitter();
    const exits: number[] = [];

    guardOutputStreams([stream], (code) => exits.push(code));
    stream.emit("error", Object.assign(new Error("write EPIPE"), { code: "EPIPE" }));

    expect(exits).toEqual([0]);
    expect(isBrokenPipeError(Object.assign(new Error("x"), { code: "EPIPE" }))).toBe(true);
  });

  it("reports other stream errors as a failure", async () => {
    const { isBrokenPipeError, guardOutputStreams } = await import("../cli/output-guard.js");
    const stream = new EventEmitter();
    const exits: number[] = [];

    guardOutputStreams([stream], (code) => exits.push(code));
    stream.emit("error", Object.assign(new Error("EACCES"), { code: "EACCES" }));

    expect(exits).toEqual([1]);
    expect(isBrokenPipeError(new Error("plain"))).toBe(false);
    expect(isBrokenPipeError(null)).toBe(false);
  });
});
