import { describe, expect, it } from "vitest";
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findSession, listSessions } from "../cli/session-store.js";

function sessionRoot(): string {
  return mkdtempSync(join(tmpdir(), "jf-session-store-"));
}

/** Write a session transcript with the given number of filler entries. */
function writeTranscript(root: string, id: string, fillerEntries: number): string {
  mkdirSync(root, { recursive: true });
  const filePath = join(root, `2026-01-01T00-00-00-000Z_${id}.jsonl`);
  const lines = [
    JSON.stringify({ type: "session", version: 3, id, timestamp: "2026-01-01T00:00:00.000Z", cwd: root }),
  ];
  for (let index = 0; index < fillerEntries; index += 1) {
    lines.push(JSON.stringify({ type: "message", id: `${id}-m${index}`, role: "user", content: "x".repeat(512) }));
  }
  writeFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
  return filePath;
}

describe("session store metadata", () => {
  it("finds a session by its id without reading the whole transcript", () => {
    const root = sessionRoot();
    const id = "019f2866-29df-705f-8ec9-0f30cc6b5469";
    const filePath = writeTranscript(root, id, 4_000);

    const found = findSession([root], id);

    expect(found?.filePath).toBe(filePath);
    expect(found?.timestamp).toBe("2026-01-01T00:00:00.000Z");
  });

  it("keeps the lookup fast for a large transcript", () => {
    const root = sessionRoot();
    const id = "019f2866-29df-705f-8ec9-0f30cc6b546a";
    writeTranscript(root, id, 40_000);

    const started = Date.now();
    const found = findSession([root], id);
    const elapsed = Date.now() - started;

    expect(found?.id).toBe(id);
    // The transcript is several megabytes; the lookup must stay well below a second.
    expect(elapsed).toBeLessThan(1_000);
  });

  it("reads tags that were appended after the scan window", () => {
    const root = sessionRoot();
    const id = "019f2866-29df-705f-8ec9-0f30cc6b546b";
    const filePath = writeTranscript(root, id, 300);
    appendFileSync(
      filePath,
      `${JSON.stringify({ type: "custom", customType: "jf_tags", data: { tags: ["alpha", "beta"] } })}\n`,
      "utf8",
    );

    const listed = listSessions([root]);

    expect(listed[0]?.tags).toEqual(["alpha", "beta"]);
  });

  it("keeps the latest display name of a long transcript", () => {
    const root = sessionRoot();
    const id = "019f2866-29df-705f-8ec9-0f30cc6b546c";
    const filePath = writeTranscript(root, id, 300);
    appendFileSync(
      filePath,
      `${JSON.stringify({ type: "session_info", id: `${id}-info`, parentId: id, timestamp: "2026-01-02T00:00:00.000Z", name: "latest name" })}\n`,
      "utf8",
    );

    const listed = listSessions([root]);

    expect(listed[0]?.name).toBe("latest name");
  });

  it("returns no session for an unknown id", () => {
    const root = sessionRoot();
    writeTranscript(root, "019f2866-29df-705f-8ec9-0f30cc6b546d", 2);

    expect(findSession([root], "00000000-0000-4000-8000-000000000000")).toBeUndefined();
  });
});
