import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface SignOffSection {
  title: string;
  checked: number;
  pending: number;
}

export interface SignOffReport {
  path: string;
  exists: boolean;
  sections: SignOffSection[];
  missingSections: string[];
  pendingApprovals: string[];
}

/** Approval sections that must exist in the sign-off checklist. */
export const REQUIRED_APPROVERS = ["Tech Lead", "Security Team", "SRE", "Product Owner", "QA"];

const SECTION_PATTERN = /^#{2,3}\s+(.+)$/gm;
const CHECKBOX_PATTERN = /^\s*-\s*\[( |x|X)\]/gm;

function countCheckboxes(section: string): { checked: number; pending: number } {
  const matches = [...section.matchAll(CHECKBOX_PATTERN)];
  return {
    checked: matches.filter((match) => match[1] !== " ").length,
    pending: matches.filter((match) => match[1] === " ").length,
  };
}

export function parseSignOffChecklist(content: string): { sections: SignOffSection[]; missingSections: string[] } {
  const headings = [...content.matchAll(SECTION_PATTERN)];
  const sections: SignOffSection[] = [];
  headings.forEach((heading, index) => {
    const start = (heading.index ?? 0) + heading[0].length;
    const end = headings[index + 1]?.index ?? content.length;
    const body = content.slice(start, end);
    const { checked, pending } = countCheckboxes(body);
    sections.push({ title: heading[1].trim(), checked, pending });
  });
  const titles = sections.map((section) => section.title.toLowerCase());
  const missingSections = REQUIRED_APPROVERS.filter(
    (approver) => !titles.some((title) => title.includes(approver.toLowerCase())),
  );
  return { sections, missingSections };
}

export function readSignOffReport(checklistPath: string): SignOffReport {
  if (!existsSync(checklistPath)) {
    return { path: checklistPath, exists: false, sections: [], missingSections: [...REQUIRED_APPROVERS], pendingApprovals: [] };
  }
  const content = readFileSync(checklistPath, "utf8");
  const { sections, missingSections } = parseSignOffChecklist(content);
  const pendingApprovals = sections
    .filter((section) => REQUIRED_APPROVERS.some((approver) => section.title.toLowerCase().includes(approver.toLowerCase())))
    .filter((section) => section.pending > 0)
    .map((section) => section.title);
  return { path: checklistPath, exists: true, sections, missingSections, pendingApprovals };
}

export async function main(): Promise<number> {
  const checklistPath = join(process.cwd(), "docs", "SIGN_OFF_CHECKLIST.md");
  const report = readSignOffReport(checklistPath);
  if (!report.exists) {
    process.stderr.write(`❌ Sign-off checklist missing: ${checklistPath}\n`);
    return 1;
  }
  if (report.missingSections.length > 0) {
    process.stderr.write(`❌ Sign-off checklist is missing approval sections: ${report.missingSections.join(", ")}\n`);
    return 1;
  }
  const pending = report.pendingApprovals.length;
  if (pending > 0) {
    process.stdout.write(`⚠️  ${pending} approval section(s) still pending: ${report.pendingApprovals.join(", ")}\n`);
  } else {
    process.stdout.write("✓ All approval sections are complete\n");
  }
  process.stdout.write(`✓ Sign-off checklist validated (${report.sections.length} sections)\n`);
  return 0;
}

const invokedDirectly = process.argv[1]?.endsWith("sign-off-check.ts") ?? false;
if (invokedDirectly) {
  process.exitCode = await main();
}
