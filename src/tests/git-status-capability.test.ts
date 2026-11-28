import { describe, expect, it } from "vitest";
import { execute } from "../extensions/capability-system/plugins/git/capabilities/status.js";

/** A context whose exec returns a fixed git result. */
function fakeContext(result: { code: number; stdout?: string; stderr?: string } | Error) {
  return {
    cwd: "/tmp/repo",
    exec: async () => {
      if (result instanceof Error) throw result;
      return { code: result.code, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
    },
  } as any;
}

/** The porcelain output of a branch with one file per state. */
const PORCELAIN = [
  '## main...origin/main [ahead 1]',
  'M  staged.ts',
  ' M unstaged.ts',
  '?? untracked.ts',
].join('\n');

describe("git status capability", () => {
  it("reports the branch and the file counts", async () => {
    const result = await execute({}, fakeContext({ code: 0, stdout: PORCELAIN }));

    expect(result.isError).toBe(false);
    expect(result.details.branch).toBe("main");
    expect(result.details.staged).toHaveLength(1);
    expect(result.details.unstaged).toHaveLength(1);
    expect(result.details.untracked).toHaveLength(1);
    expect(result.details.totalFiles).toBe(3);
  });

  it("keeps the status code in front of the file name", async () => {
    const result = await execute({}, fakeContext({ code: 0, stdout: PORCELAIN }));

    expect(result.details.staged[0]).toBe("M  staged.ts");
    expect(result.details.unstaged[0]).toBe(" M unstaged.ts");
  });

  it("renders the summary of the working tree", async () => {
    const result = await execute({}, fakeContext({ code: 0, stdout: PORCELAIN }));

    const text = result.content[0].text;
    expect(text).toContain("Branch: main");
    expect(text).toContain("Staged: 1");
    expect(text).toContain("Unstaged: 1");
    expect(text).toContain("Untracked: 1");
  });

  it("handles an empty working tree", async () => {
    const result = await execute({}, fakeContext({ code: 0, stdout: "## main\n" }));

    expect(result.details.staged).toEqual([]);
    expect(result.details.totalFiles).toBe(0);
    expect(result.details.branch).toBe("main");
  });

  it("does not report the branch header as a staged file", async () => {
    const result = await execute({}, fakeContext({ code: 0, stdout: "## main...origin/main [ahead 1]\n" }));

    expect(result.details.staged).toEqual([]);
  });

  it("reports an unknown branch when the header is missing", async () => {
    const result = await execute({}, fakeContext({ code: 0, stdout: "M  staged.ts" }));

    expect(result.details.branch).toBe("(unknown)");
  });

  it("maps a failed git call to an error result", async () => {
    const result = await execute({}, fakeContext({ code: 128, stderr: "not a git repository" }));

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("not a git repository");
    expect(result.details.exitCode).toBe(128);
  });

  it("maps a thrown error to an error result", async () => {
    const result = await execute({}, fakeContext(new Error("exec unavailable")));

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("exec unavailable");
    expect(result.details.error).toBe("exec unavailable");
  });
});
