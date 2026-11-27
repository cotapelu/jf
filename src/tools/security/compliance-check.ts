import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export interface ComplianceReport {
  ok: boolean;
  missingStandards: string[];
  checkedControls: number;
  hasAuditDate: boolean;
}

export const REQUIRED_STANDARDS = ["GDPR", "HIPAA", "PCI DSS", "SOX", "COPPA"] as const;

const DEFAULT_PATH = "docs/COMPLIANCE.md";

export function checkCompliance(content: string): ComplianceReport {
  const uppercase = content.toUpperCase();
  const missingStandards = REQUIRED_STANDARDS.filter((standard) => !uppercase.includes(standard.toUpperCase()));
  const checkedControls = (content.match(/\[x\]/gi) ?? []).length;
  const hasAuditDate = /next\s+audit/i.test(content);
  return {
    ok: missingStandards.length === 0 && checkedControls > 0 && hasAuditDate,
    missingStandards,
    checkedControls,
    hasAuditDate,
  };
}

function resolveDocumentPath(argv: string[]): string {
  const candidate = argv.find((argument) => !argument.startsWith("--"));
  return resolve(candidate ?? DEFAULT_PATH);
}

export async function main(argv: string[]): Promise<number> {
  const path = resolveDocumentPath(argv);
  if (!existsSync(path)) {
    process.stderr.write(`❌ Compliance document not found: ${path}\n`);
    return 1;
  }
  const report = checkCompliance(readFileSync(path, "utf8"));
  if (!report.ok) {
    process.stderr.write(`❌ Compliance matrix incomplete: ${path}\n`);
    if (report.missingStandards.length > 0) {
      process.stderr.write(`   Missing standards: ${report.missingStandards.join(", ")}\n`);
    }
    if (report.checkedControls === 0) {
      process.stderr.write("   No checked controls ([x]) found\n");
    }
    if (!report.hasAuditDate) {
      process.stderr.write("   Missing 'Next Audit' date\n");
    }
    return 1;
  }
  process.stdout.write(`✓ Compliance matrix complete: ${path} (${report.checkedControls} checked controls)\n`);
  return 0;
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
