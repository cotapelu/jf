import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  checkCompliance,
  main as complianceMain,
  type ComplianceReport,
} from "../tools/security/compliance-check.js";
import {
  isLikelyPlaceholder,
  main as secretScanMain,
  redact,
  scanDirectory,
  scanText,
  type SecretFinding,
} from "../tools/security/secret-scan.js";

const joinParts = (parts: string[]): string => parts.join("");

async function runQuietly<T>(run: () => Promise<T>): Promise<T> {
  const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  try {
    return await run();
  } finally {
    stdout.mockRestore();
    stderr.mockRestore();
  }
}

const AWS_KEY = joinParts(["AKIA", "Z7Y2X9Q4M1N8P3R6"]);
const AWS_PUBLIC_EXAMPLE = joinParts(["AKIA", "IOSFODNN7", "EXAMPLE"]);
const GITHUB_TOKEN = joinParts(["ghp_", "A1b2C3d4E5f6G7h8", "I9j0K1l2M3n4O5p6", "Q7r8"]);
const JWT = joinParts([
  "eyJhbGciOiJIUzI1NiJ9.",
  "eyJzdWIiOiIxMjM0NTY3ODkwIn0.",
  "dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
]);
const PRIVATE_KEY = joinParts(["-----BEGIN RSA ", "PRIVATE KEY-----"]);
const GENERIC_SECRET = joinParts(["xQ7vN2", "pL9mR4t", "Z8wB6cD", "3fH1"]);

describe("secret scanner", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "jf-secret-scan-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("detects high-confidence secret formats with line numbers", () => {
    const content = [
      `const aws = "${AWS_KEY}";`,
      `const token = "${GITHUB_TOKEN}";`,
      `const jwt = "${JWT}";`,
    ].join("\n");

    const findings = scanText(content, "sample.ts");

    expect(findings.map((finding) => finding.ruleId)).toEqual([
      "aws-access-key-id",
      "github-token",
      "jwt-token",
    ]);
    expect(findings.map((finding) => finding.line)).toEqual([1, 2, 3]);
  });

  it("detects private key blocks", () => {
    const content = `${PRIVATE_KEY}\nMIIEow==\n`;

    const findings = scanText(content, "key.pem");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.ruleId).toBe("private-key-block");
  });

  it("detects generic credentials that look like real secrets", () => {
    const content = `const apiKey = "${GENERIC_SECRET}";`;

    const findings = scanText(content, "config.ts");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.ruleId).toBe("generic-api-key");
  });

  it("ignores placeholders, env references and public examples", () => {
    const content = [
      'const apiKey: "$KILO_API_KEY";',
      'const token = "process.env.GITHUB_TOKEN";',
      'const password = "your-api-key-here";',
      'const secret = "MY_API_KEY";',
      `const documented = "${AWS_PUBLIC_EXAMPLE}";`,
    ].join("\n");

    expect(scanText(content, "config.ts")).toEqual([]);
  });

  it("honours the jf-allow-secret marker", () => {
    const content = `const token = "${GITHUB_TOKEN}"; // jf-allow-secret`;

    expect(scanText(content, "fixture.ts")).toEqual([]);
  });

  it("classifies placeholder values", () => {
    expect(isLikelyPlaceholder("$KILO_API_KEY")).toBe(true);
    expect(isLikelyPlaceholder("process.env.TOKEN")).toBe(true);
    expect(isLikelyPlaceholder("changeme")).toBe(true);
    expect(isLikelyPlaceholder("MY_API_KEY")).toBe(true);
    expect(isLikelyPlaceholder(GENERIC_SECRET)).toBe(false);
  });

  it("redacts secret material in findings", () => {
    const content = `const token = "${GITHUB_TOKEN}";`;

    const findings = scanText(content, "sample.ts");

    expect(findings[0]?.redacted).not.toContain(GITHUB_TOKEN);
    expect(findings[0]?.redacted).toContain("ghp_");
  });

  it("redacts short and long values safely", () => {
    expect(redact("short")).toBe("***");
    expect(redact("0123456789abcdef")).toContain("0123");
  });

  it("scans a directory and reports offending files", () => {
    mkdirSync(join(root, "nested"));
    writeFileSync(join(root, "nested", "creds.ts"), `const key = "${GITHUB_TOKEN}";\n`);
    writeFileSync(join(root, "clean.ts"), 'const key = "$FROM_ENV";\n');

    const findings = scanDirectory(root);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.file).toContain("creds.ts");
  });

  it("ignores binary and oversized files", () => {
    writeFileSync(join(root, "binary.bin"), Buffer.from([0x00, 0x01, 0x02, 0x03]));
    writeFileSync(join(root, "large.txt"), "x".repeat(2_000_000));

    expect(scanDirectory(root)).toEqual([]);
  });

  it("returns no findings for a clean directory", () => {
    writeFileSync(join(root, "clean.ts"), "export const value = 1;\n");

    const findings: SecretFinding[] = scanDirectory(root);

    expect(findings).toEqual([]);
  });

  it("exits non-zero when secrets are detected", async () => {
    writeFileSync(join(root, "creds.ts"), `const key = "${GITHUB_TOKEN}";\n`);

    await expect(runQuietly(() => secretScanMain([root]))).resolves.toBe(1);
  });

  it("exits zero for a clean directory", async () => {
    writeFileSync(join(root, "clean.ts"), "export const value = 1;\n");

    await expect(runQuietly(() => secretScanMain([root]))).resolves.toBe(0);
  });

  it("accepts the --path argument form", async () => {
    writeFileSync(join(root, "clean.ts"), "export const value = 1;\n");

    await expect(runQuietly(() => secretScanMain(["--path", root]))).resolves.toBe(0);
  });
});

describe("compliance checker", () => {
  const completeDocument = [
    "# Compliance",
    "## GDPR",
    "- [x] No PII in logs",
    "## HIPAA",
    "Not applicable",
    "## PCI DSS",
    "Not applicable",
    "## SOX",
    "Not applicable",
    "## COPPA",
    "Not applicable",
    "Next Audit: 2027-05-27",
  ].join("\n");

  it("accepts a complete compliance matrix", () => {
    const report: ComplianceReport = checkCompliance(completeDocument);

    expect(report.ok).toBe(true);
    expect(report.missingStandards).toEqual([]);
    expect(report.checkedControls).toBe(1);
  });

  it("reports missing standards and unchecked controls", () => {
    const report = checkCompliance("# Compliance\n## GDPR\nNo controls yet.\n");

    expect(report.ok).toBe(false);
    expect(report.missingStandards).toContain("HIPAA");
    expect(report.missingStandards).toContain("COPPA");
    expect(report.checkedControls).toBe(0);
    expect(report.hasAuditDate).toBe(false);
  });

  it("exits zero for a complete compliance document", async () => {
    const directory = mkdtempSync(join(tmpdir(), "jf-compliance-"));
    const path = join(directory, "COMPLIANCE.md");
    writeFileSync(path, completeDocument);

    await expect(runQuietly(() => complianceMain([path]))).resolves.toBe(0);
    rmSync(directory, { recursive: true, force: true });
  });

  it("exits non-zero for an incomplete compliance document", async () => {
    const directory = mkdtempSync(join(tmpdir(), "jf-compliance-"));
    const path = join(directory, "COMPLIANCE.md");
    writeFileSync(path, "# Compliance\n## GDPR\nnothing checked\n");

    await expect(runQuietly(() => complianceMain([path]))).resolves.toBe(1);
    rmSync(directory, { recursive: true, force: true });
  });

  it("exits non-zero when the compliance document is missing", async () => {
    const directory = mkdtempSync(join(tmpdir(), "jf-compliance-"));

    await expect(runQuietly(() => complianceMain([join(directory, "missing.md")]))).resolves.toBe(1);
    rmSync(directory, { recursive: true, force: true });
  });
});
