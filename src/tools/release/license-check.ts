import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface LicenseFinding {
  package: string;
  license: string;
  reason: string;
}

/** Licenses that are not acceptable for an Apache-2.0 distributed package. */
export const FORBIDDEN_LICENSE_PATTERNS: readonly RegExp[] = [
  /AGPL/i,
  /GPL/i,
  /SSPL/i,
  /BUSL/i,
  /Commons Clause/i,
  /UNLICENSED/i,
  /SEE LICENSE IN/i,
];

export const ALLOWED_LICENSE_PATTERNS: readonly RegExp[] = [
  /^MIT/i,
  /^ISC/i,
  /^Apache/i,
  /^BSD/i,
  /^0BSD/i,
  /^CC0/i,
  /^Unlicense/i,
  /^Python Software Foundation/i,
  /^BlueOak/i,
];

export function evaluateLicense(packageName: string, license: string): LicenseFinding | null {
  const trimmed = license.trim();
  if (!trimmed) {
    return { package: packageName, license: trimmed, reason: "missing license field" };
  }
  if (FORBIDDEN_LICENSE_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return { package: packageName, license: trimmed, reason: "copyleft or source-available license" };
  }
  if (ALLOWED_LICENSE_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return null;
  }
  return { package: packageName, license: trimmed, reason: "unrecognized license" };
}

export function readPackageLicense(packageJsonPath: string): string {
  if (!existsSync(packageJsonPath)) {
    return "";
  }
  const parsed = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
    license?: string | { type?: string };
    licenses?: Array<{ type?: string }>;
  };
  if (typeof parsed.license === "string") {
    return parsed.license;
  }
  if (parsed.license && typeof parsed.license === "object" && parsed.license.type) {
    return parsed.license.type;
  }
  const first = parsed.licenses?.[0]?.type;
  return first ?? "";
}

export function collectDependencyNames(manifest: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }): string[] {
  return Object.keys({ ...(manifest.dependencies ?? {}), ...(manifest.devDependencies ?? {}) });
}

export function scanDependencyLicenses(
  dependencyNames: string[],
  readLicense: (name: string) => string,
): LicenseFinding[] {
  const findings: LicenseFinding[] = [];
  for (const name of dependencyNames) {
    const finding = evaluateLicense(name, readLicense(name));
    if (finding) {
      findings.push(finding);
    }
  }
  return findings;
}

export async function main(): Promise<number> {
  const root = process.cwd();
  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const names = collectDependencyNames(manifest);
  const findings = scanDependencyLicenses(names, (name) =>
    readPackageLicense(join(root, "node_modules", name, "package.json")),
  );
  if (findings.length > 0) {
    process.stderr.write(`❌ ${findings.length} dependency license(s) need review:\n`);
    for (const finding of findings) {
      process.stderr.write(`   ${finding.package}: ${finding.license || "(none)"} — ${finding.reason}\n`);
    }
    return 1;
  }
  process.stdout.write(`✓ License scan passed (${names.length} dependencies)\n`);
  return 0;
}

const invokedDirectly = process.argv[1]?.endsWith("license-check.ts") ?? false;
if (invokedDirectly) {
  process.exitCode = await main();
}
