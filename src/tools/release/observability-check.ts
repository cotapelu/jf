import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface ObservabilityFinding {
  check: string;
  detail: string;
}

const LOG_FILES = ["logger.ts", join("extensions", "utils", "logger.ts")];

/**
 * Verify that the runtime exposes observable behaviour:
 * a structured logger with distinct channels, diagnostics kept off stdout and
 * no direct console output in production sources.
 */
export function validateObservability(root: string): ObservabilityFinding[] {
  const findings: ObservabilityFinding[] = [];
  const sourceRoot = join(root, "src");
  for (const relative of LOG_FILES) {
    const path = join(sourceRoot, relative);
    try {
      const content = readFileSync(path, "utf8");
      if (!content.includes("process.stderr.write")) {
        findings.push({ check: `logger.${relative}`, detail: "no stderr channel" });
      }
    } catch {
      findings.push({ check: `logger.${relative}`, detail: "missing" });
    }
  }
  findings.push(...findConsoleOutput(sourceRoot));
  return findings;
}

function findConsoleOutput(directory: string): ObservabilityFinding[] {
  const findings: ObservabilityFinding[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      findings.push(...findConsoleOutput(fullPath));
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".ts") || entry.name.endsWith(".test.ts")) continue;
    const content = readFileSync(fullPath, "utf8");
    if (/console\.(log|debug)\(/.test(content)) {
      findings.push({ check: `stdout.${fullPath.replace(directory, "src")}`, detail: "direct console output" });
    }
  }
  return findings;
}

export async function main(): Promise<number> {
  const findings = validateObservability(process.cwd());
  if (findings.length > 0) {
    process.stderr.write(`❌ ${findings.length} observability problem(s):\n`);
    for (const finding of findings) {
      process.stderr.write(`   ${finding.check}: ${finding.detail}\n`);
    }
    return 1;
  }
  process.stdout.write("✓ Observability validation passed\n");
  return 0;
}

const invokedDirectly = process.argv[1]?.endsWith("observability-check.ts") ?? false;
if (invokedDirectly) {
  process.exitCode = await main();
}
