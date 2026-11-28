#!/usr/bin/env node
/**
 * Characterization and security tests for the git plugin capabilities (Cycle 165).
 *
 * The capabilities build the argument vector of a git command from user supplied
 * identifiers. A identifier that starts with "-" is parsed by git as an option
 * (CWE-88 argument injection): `git checkout -f` silently discards the
 * uncommitted changes of the working tree.
 */

import { describe, expect, it } from "vitest";
import { execute as gitAdd } from "../extensions/capability-system/plugins/git/capabilities/add.js";
import { execute as gitBranch } from "../extensions/capability-system/plugins/git/capabilities/branch.js";
import { execute as gitCheckout } from "../extensions/capability-system/plugins/git/capabilities/checkout.js";
import { execute as gitCommit } from "../extensions/capability-system/plugins/git/capabilities/commit.js";
import { execute as gitDiff } from "../extensions/capability-system/plugins/git/capabilities/diff.js";
import { execute as gitLog } from "../extensions/capability-system/plugins/git/capabilities/log.js";
import { execute as gitPull } from "../extensions/capability-system/plugins/git/capabilities/pull.js";
import { execute as gitPush } from "../extensions/capability-system/plugins/git/capabilities/push.js";
import { renderResult } from "../extensions/capability-system/plugins/git/renderers/status-renderer.js";

/** A context that records every command it runs. */
function fakeContext(result: { code: number; stdout?: string; stderr?: string } | Error) {
  const calls: Array<{ command: string; args: string[] }> = [];
  return {
    calls,
    cwd: "/tmp/repo",
    exec: async (command: string, args: string[]) => {
      calls.push({ command, args });
      if (result instanceof Error) throw result;
      return { code: result.code, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
    },
  } as any;
}

/** The text of the first content entry of a result. */
function textOf(result: any): string {
  return result.content[0].text;
}

describe("git add capability", () => {
  it("stages the given files", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitAdd({ files: ["a.ts", "b.ts"] }, ctx);

    expect(ctx.calls[0]).toEqual({ command: "git", args: ["add", "--", "a.ts", "b.ts"] });
    expect(result.isError).toBe(false);
    expect(textOf(result)).toContain("Staged a.ts, b.ts");
  });

  it("stages all changes", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitAdd({ all: true }, ctx);

    expect(ctx.calls[0].args).toEqual(["add", "-A"]);
  });

  it("requires files or all", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitAdd({}, ctx);

    expect(result.isError).toBe(true);
    expect(ctx.calls).toHaveLength(0);
  });

  it("reports a failed command", async () => {
    const ctx = fakeContext({ code: 1, stderr: "fatal: pathspec" });

    const result = await gitAdd({ files: ["a.ts"] }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("git add failed");
    expect(result.details.exitCode).toBe(1);
  });

  it("rejects a file name that git would parse as an option", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitAdd({ files: ["--all"] }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/must not start with '-'/);
    expect(ctx.calls).toHaveLength(0);
  });
});

describe("git branch capability", () => {
  it("lists the branches", async () => {
    const ctx = fakeContext({ code: 0, stdout: "  main\n* work\n" });

    const result = await gitBranch({ action: "list" }, ctx);

    expect(ctx.calls[0].args).toEqual(["branch", "-a"]);
    expect(result.isError).toBe(false);
    expect(textOf(result)).toBe("main\n* work");
  });

  it("creates a branch", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitBranch({ action: "create", name: "feature" }, ctx);

    expect(ctx.calls[0].args).toEqual(["branch", "--", "feature"]);
  });

  it("deletes a branch", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitBranch({ action: "delete", name: "feature" }, ctx);

    expect(ctx.calls[0].args).toEqual(["branch", "-d", "--", "feature"]);
  });

  it("requires a name for create and delete", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitBranch({ action: "create" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("name required for create");
    expect(ctx.calls).toHaveLength(0);
  });

  it("rejects a branch name that git would parse as an option", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitBranch({ action: "create", name: "-d" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/must not start with '-'/);
    expect(ctx.calls).toHaveLength(0);
  });
});

describe("git checkout capability", () => {
  it("checks out a branch", async () => {
    const ctx = fakeContext({ code: 0, stdout: "Switched to branch 'main'\n" });

    const result = await gitCheckout({ branch: "main" }, ctx);

    expect(ctx.calls[0].args).toEqual(["checkout", "main"]);
    expect(result.isError).toBe(false);
    expect(result.details.branch).toBe("main");
  });

  it("creates the branch when asked", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitCheckout({ branch: "new", create: true }, ctx);

    expect(ctx.calls[0].args).toEqual(["checkout", "-b", "new"]);
  });

  it("falls back to a message when git prints nothing", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitCheckout({ branch: "main" }, ctx);

    expect(textOf(result)).toBe("Switched to main");
  });

  it("rejects a branch that git would parse as an option", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitCheckout({ branch: "-f" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/must not start with '-'/);
    expect(ctx.calls).toHaveLength(0);
  });
});

describe("git commit capability", () => {
  it("commits with the given message", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitCommit({ message: "fix: the thing" }, ctx);

    expect(ctx.calls[0].args).toEqual(["commit", "-m", "fix: the thing"]);
    expect(result.isError).toBe(false);
    expect(textOf(result)).toBe("✅ Committed");
  });

  it("stages everything and amends", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitCommit({ message: "msg", all: true, amend: true }, ctx);

    expect(ctx.calls[0].args).toEqual(["commit", "-a", "--amend", "-m", "msg"]);
  });

  it("reports a failed commit", async () => {
    const ctx = fakeContext({ code: 1, stderr: "nothing to commit" });

    const result = await gitCommit({ message: "msg" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("git commit failed");
  });

  it("reports a thrown error", async () => {
    const ctx = fakeContext(new Error("spawn failed"));

    const result = await gitCommit({ message: "msg" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("spawn failed");
  });
});

describe("git diff capability", () => {
  it("diffs against HEAD by default", async () => {
    const ctx = fakeContext({ code: 0, stdout: "diff --git a/a b/a" });

    const result = await gitDiff({}, ctx);

    expect(ctx.calls[0].args).toEqual(["diff", "HEAD", "--color=never"]);
    expect(result.isError).toBe(false);
    expect(result.details.revision).toBe("HEAD");
  });

  it("diffs against a given revision", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitDiff({ revision: "HEAD~1" }, ctx);

    expect(ctx.calls[0].args).toEqual(["diff", "HEAD~1", "--color=never"]);
    expect(result.details.revision).toBe("HEAD~1");
  });

  it("reports an empty diff", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitDiff({}, ctx);

    expect(textOf(result)).toBe("(no changes)");
  });

  it("rejects a revision that git would parse as an option", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitDiff({ revision: "--cached" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/must not start with '-'/);
    expect(ctx.calls).toHaveLength(0);
  });
});

describe("git log capability", () => {
  it("shows ten commits by default", async () => {
    const ctx = fakeContext({ code: 0, stdout: "a\nb\n" });

    const result = await gitLog({}, ctx);

    expect(ctx.calls[0].args).toEqual(["log", "-10", "--oneline", "--graph", "--decorate"]);
    expect(result.details.count).toBe(2);
  });

  it("honours the requested count", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitLog({ count: 5 }, ctx);

    expect(ctx.calls[0].args[1]).toBe("-5");
  });

  it("keeps the count inside the documented range", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitLog({ count: 5000 }, ctx);

    expect(ctx.calls[0].args[1]).toBe("-100");
  });
});

describe("git pull capability", () => {
  it("pulls from origin by default", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitPull({}, ctx);

    expect(ctx.calls[0].args).toEqual(["pull", "origin"]);
    expect(result.isError).toBe(false);
    expect(textOf(result)).toBe("✅ Pulled from origin");
  });

  it("pulls a given branch of a given remote", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitPull({ remote: "upstream", branch: "main" }, ctx);

    expect(ctx.calls[0].args).toEqual(["pull", "upstream", "main"]);
  });

  it("rejects a remote that git would parse as an option", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitPull({ remote: "--rebase" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/must not start with '-'/);
    expect(ctx.calls).toHaveLength(0);
  });

  it("rejects a branch that git would parse as an option", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitPull({ remote: "origin", branch: "--delete" }, ctx);

    expect(result.isError).toBe(true);
    expect(ctx.calls).toHaveLength(0);
  });
});

describe("git push capability", () => {
  it("pushes to origin by default", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitPush({}, ctx);

    expect(ctx.calls[0].args).toEqual(["push", "origin"]);
    expect(result.isError).toBe(false);
    expect(textOf(result)).toBe("✅ Pushed to origin");
  });

  it("sets the upstream and pushes a branch", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    await gitPush({ remote: "origin", branch: "main", setUpstream: true }, ctx);

    expect(ctx.calls[0].args).toEqual(["push", "-u", "origin", "main"]);
  });

  it("reports a rejected push", async () => {
    const ctx = fakeContext({ code: 1, stderr: "rejected" });

    const result = await gitPush({}, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("git push failed");
    expect(result.details.exitCode).toBe(1);
  });

  it("rejects a remote that git would parse as an option", async () => {
    const ctx = fakeContext({ code: 0, stdout: "" });

    const result = await gitPush({ remote: "--mirror" }, ctx);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/must not start with '-'/);
    expect(ctx.calls).toHaveLength(0);
  });
});

describe("git status renderer", () => {
  /** A theme that returns the text unchanged. */
  const theme = {
    fg: (_color: string, text: string) => text,
  };

  /** The rendered lines of a component. */
  function renderedLines(component: any): string {
    return component.render(80).join("\n");
  }

  it("lists the files of every group", () => {
    const result = {
      isError: false,
      details: {
        branch: "main",
        staged: ["a.ts"],
        unstaged: ["b.ts"],
        untracked: ["c.ts"],
      },
    };

    const rendered = renderResult(result, {}, theme);

    const lines = renderedLines(rendered);
    expect(lines).toContain("Branch: main");
    expect(lines).toContain("Staged: 1");
    expect(lines).toContain("  ✓ a.ts");
    expect(lines).toContain("  ✗ b.ts");
    expect(lines).toContain("  ? c.ts");
  });

  it("keeps the count of an empty group", () => {
    const result = {
      isError: false,
      details: { branch: "main", staged: [], unstaged: [], untracked: [] },
    };

    const rendered = renderResult(result, {}, theme);

    const lines = renderedLines(rendered);
    expect(lines).toContain("Staged: 0");
    expect(lines).toContain("Unstaged: 0");
    expect(lines).toContain("Untracked: 0");
  });

  it("renders an error result", () => {
    const rendered = renderResult({ isError: true, details: { error: "boom" } }, {}, theme);

    expect(renderedLines(rendered)).toContain("boom");
  });
});
