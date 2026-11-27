import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface ConfigFinding {
  check: string;
  detail: string;
}

const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/**
 * Validate the repository configuration that the release depends on:
 * manifest fields, publish allowlist, TypeScript strictness, coverage thresholds
 * and the presence of the gate entrypoints.
 */
export function validateProjectConfig(root: string): ConfigFinding[] {
  const findings: ConfigFinding[] = [];
  const manifestPath = join(root, "package.json");
  if (!existsSync(manifestPath)) {
    return [{ check: "package.json", detail: "missing" }];
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    name?: string;
    version?: string;
    bin?: Record<string, string>;
    files?: string[];
    scripts?: Record<string, string>;
  };
  if (!manifest.name) {
    findings.push({ check: "package.name", detail: "missing" });
  }
  if (!manifest.version || !SEMVER_PATTERN.test(manifest.version)) {
    findings.push({ check: "package.version", detail: `invalid semver: ${manifest.version ?? "(none)"}` });
  }
  if (!manifest.files?.includes("dist")) {
    findings.push({ check: "package.files", detail: "publish allowlist must include dist" });
  }
  for (const [name, target] of Object.entries(manifest.bin ?? {})) {
    if (!existsSync(join(root, target))) {
      findings.push({ check: `package.bin.${name}`, detail: `target missing: ${target}` });
    }
  }
  const requiredScripts = ["build", "test", "lint", "typecheck", "secret-scan", "compliance-check", "package-audit"];
  for (const script of requiredScripts) {
    if (!manifest.scripts?.[script]) {
      findings.push({ check: `scripts.${script}`, detail: "missing" });
    }
  }
  findings.push(...validateTsConfig(root));
  findings.push(...validateVitestConfig(root));
  findings.push(...validateMakefile(root));
  return findings;
}

function validateTsConfig(root: string): ConfigFinding[] {
  const path = join(root, "tsconfig.json");
  if (!existsSync(path)) {
    return [{ check: "tsconfig.json", detail: "missing" }];
  }
  const config = JSON.parse(readFileSync(path, "utf8")) as { compilerOptions?: { strict?: boolean } };
  if (config.compilerOptions?.strict !== true) {
    return [{ check: "tsconfig.strict", detail: "strict mode must be enabled" }];
  }
  return [];
}

function validateVitestConfig(root: string): ConfigFinding[] {
  const path = join(root, "vitest.config.ts");
  if (!existsSync(path)) {
    return [{ check: "vitest.config.ts", detail: "missing" }];
  }
  const content = readFileSync(path, "utf8");
  const thresholds = ["statements", "branches", "functions", "lines"];
  const findings: ConfigFinding[] = [];
  for (const metric of thresholds) {
    const match = content.match(new RegExp(`${metric}\\s*:\\s*(\\d+)`));
    if (!match || Number(match[1]) < 80) {
      findings.push({ check: `coverage.${metric}`, detail: "threshold must be at least 80" });
    }
  }
  return findings;
}

function validateMakefile(root: string): ConfigFinding[] {
  const path = join(root, "Makefile");
  if (!existsSync(path)) {
    return [{ check: "Makefile", detail: "missing" }];
  }
  const content = readFileSync(path, "utf8");
  const required = ["quality-gates:", "all-gates:", "quality:", "sign-off:", "packaging:"];
  return required
    .filter((target) => !content.includes(target))
    .map((target) => ({ check: `Makefile.${target}`, detail: "target missing" }));
}

export async function main(): Promise<number> {
  const findings = validateProjectConfig(process.cwd());
  if (findings.length > 0) {
    process.stderr.write(`❌ ${findings.length} configuration problem(s):\n`);
    for (const finding of findings) {
      process.stderr.write(`   ${finding.check}: ${finding.detail}\n`);
    }
    return 1;
  }
  process.stdout.write("✓ Configuration validation passed\n");
  return 0;
}

const invokedDirectly = process.argv[1]?.endsWith("config-check.ts") ?? false;
if (invokedDirectly) {
  process.exitCode = await main();
}
