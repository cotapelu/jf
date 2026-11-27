import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseSignOffChecklist,
  readSignOffReport,
  REQUIRED_APPROVERS,
} from "../tools/release/sign-off-check.js";

const root = fileURLToPath(new URL("../..", import.meta.url));

describe("sign-off checklist", () => {
  it("ships every required approval section", () => {
    const path = join(root, "docs", "SIGN_OFF_CHECKLIST.md");

    expect(existsSync(path)).toBe(true);
    const report = readSignOffReport(path);
    expect(report.exists).toBe(true);
    expect(report.missingSections).toEqual([]);
    for (const approver of REQUIRED_APPROVERS) {
      expect(report.sections.some((section) => section.title.toLowerCase().includes(approver.toLowerCase()))).toBe(true);
    }
  });

  it("reports pending approvals instead of failing", () => {
    const path = join(root, "docs", "SIGN_OFF_CHECKLIST.md");
    const report = readSignOffReport(path);

    expect(report.pendingApprovals.length).toBeGreaterThan(0);
  });

  it("detects a missing checklist", () => {
    const report = readSignOffReport(join(root, "docs", "does-not-exist.md"));

    expect(report.exists).toBe(false);
    expect(report.missingSections).toEqual(REQUIRED_APPROVERS);
  });

  it("detects missing approval sections", () => {
    const { missingSections } = parseSignOffChecklist("## Release\n\n- [ ] one item\n");

    expect(missingSections).toEqual(REQUIRED_APPROVERS);
  });

  it("counts checked and pending checkboxes per section", () => {
    const { sections } = parseSignOffChecklist(
      "## Tech Lead\n\n- [x] approved item\n- [ ] pending item\n\n## QA\n\n- [x] done\n",
    );

    const techLead = sections.find((section) => section.title === "Tech Lead");
    expect(techLead?.checked).toBe(1);
    expect(techLead?.pending).toBe(1);
  });

  it("documents the mandatory supplementary documents", () => {
    for (const document of [
      "COMPLIANCE.md",
      "SYSTEM_AUDIT_TEMPLATE.md",
      "TESTING_PIPELINE.md",
      "EDGE_CASES.md",
      "SIGN_OFF_CHECKLIST.md",
      "GOAL_REFERENCE.md",
      "PROJECT_PROFILE.md",
    ]) {
      const path = join(root, "docs", document);
      expect(existsSync(path), `${document} must exist`).toBe(true);
      expect(readFileSync(path, "utf8").length).toBeGreaterThan(200);
    }
  });
});
