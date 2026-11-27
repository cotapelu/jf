import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEFAULT_IDLE_MESSAGE,
  findProjectRoot,
  getIdleMessage,
  loadReminderMessage,
  resetIdleMessageCache,
  resolveIdleMessage,
} from "../auto-continue-reminder.js";

describe("auto-continue reminder", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "jf-reminder-"));
    resetIdleMessageCache();
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    resetIdleMessageCache();
  });

  it("finds the project root from a nested directory", () => {
    const project = join(root, "project");
    const nested = join(project, "src", "deep");
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(project, "package.json"), "{}");

    expect(findProjectRoot(nested)).toBe(project);
  });

  it("returns the start path when no project marker exists", () => {
    const orphan = join(root, "orphan");
    mkdirSync(orphan, { recursive: true });

    expect(findProjectRoot(orphan)).toBe(orphan);
  });

  it("reads a trimmed reminder file", () => {
    const file = join(root, "AUTO-CONTINUE.md");
    writeFileSync(file, "  continue the next task  \n");

    expect(loadReminderMessage(root)).toBe("continue the next task");
  });

  it("returns null for a missing or empty reminder", () => {
    expect(loadReminderMessage(root)).toBeNull();

    writeFileSync(join(root, "AUTO-CONTINUE.md"), "   \n");
    expect(loadReminderMessage(root)).toBeNull();
  });

  it("falls back to the default message", () => {
    expect(resolveIdleMessage(root)).toBe(DEFAULT_IDLE_MESSAGE);
  });

  it("caches the resolved message", () => {
    writeFileSync(join(root, "AUTO-CONTINUE.md"), "cached reminder");

    expect(getIdleMessage(root)).toBe("cached reminder");
    writeFileSync(join(root, "AUTO-CONTINUE.md"), "changed reminder");
    expect(getIdleMessage(root)).toBe("cached reminder");

    resetIdleMessageCache();
    expect(getIdleMessage(root)).toBe("changed reminder");
  });
});
