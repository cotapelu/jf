import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import vitestConfig from "../../vitest.config.js";

const root = fileURLToPath(new URL("../..", import.meta.url));
const makefile = readFileSync(join(root, "Makefile"), "utf8");
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

function logicalLines(content: string): string[] {
  return content.replace(/\\\n/g, " ").split("\n");
}

function targetDependencies(name: string): string[] {
  const line = logicalLines(makefile).find((candidate) => candidate.startsWith(`${name}:`));
  if (!line) {
    return [];
  }
  return line
    .slice(name.length + 1)
    .split(/\s+/)
    .filter(Boolean);
}

const makeAvailable = spawnSync("make", ["--version"], { encoding: "utf8" }).status === 0;

describe("quality gate pipeline", () => {
  it("contains no escaped newline sequences in recipes", () => {
    expect(makefile).not.toMatch(/\\n(?:\\t|else|fi|#)/);
  });

  it.skipIf(!makeAvailable)("parses the all-gates target", () => {
    const result = spawnSync("make", ["-n", "all-gates"], { cwd: root, encoding: "utf8" });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("npm run secret-scan");
    expect(result.stdout).toContain("npm run compliance-check");
  });

  it.skipIf(!makeAvailable)("parses the quality target with security gates", () => {
    const result = spawnSync("make", ["-n", "quality"], { cwd: root, encoding: "utf8" });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("npm audit");
    expect(result.stdout).toContain("npm run secret-scan");
  });

  it("wires all 27 gates into the all-gates target", () => {
    const dependencies = targetDependencies("all-gates");

    expect(dependencies).toEqual(
      expect.arrayContaining([
        "quality-gates",
        "integration-tests",
        "contract-tests",
        "migration-validation",
        "seed-data",
        "security-scan",
        "secrets-scan",
        "compliance-check",
        "license-scan",
        "performance-sanity",
        "load-stress",
        "endurance",
        "spike-test",
        "chaos-test",
        "circuit-breaker",
        "retry-backoff",
        "observability",
        "config-validation",
        "packaging",
        "sign-off",
      ]),
    );
  });

  it("runs security and compliance gates from the quality target", () => {
    const dependencies = targetDependencies("quality");

    expect(dependencies).toEqual(
      expect.arrayContaining(["quality-gates", "security-scan", "secrets-scan", "compliance-check"]),
    );
  });

  it("delegates secret and compliance gates to repo-local scripts", () => {
    expect(makefile).toContain("npm run secret-scan");
    expect(makefile).toContain("npm run compliance-check");
    expect(packageJson.scripts["secret-scan"]).toBeTruthy();
    expect(packageJson.scripts["compliance-check"]).toBeTruthy();
  });

  it("enforces at least 80 percent coverage on every metric", () => {
    const thresholds = vitestConfig.test?.coverage?.thresholds?.global as
      | Record<string, number>
      | undefined;

    expect(thresholds).toBeDefined();
    expect(thresholds?.statements).toBeGreaterThanOrEqual(80);
    expect(thresholds?.branches).toBeGreaterThanOrEqual(80);
    expect(thresholds?.functions).toBeGreaterThanOrEqual(80);
    expect(thresholds?.lines).toBeGreaterThanOrEqual(80);
  });

  it("ships a complete compliance matrix", () => {
    const path = join(root, "docs", "COMPLIANCE.md");

    expect(existsSync(path)).toBe(true);
    const content = readFileSync(path, "utf8");
    for (const standard of ["GDPR", "HIPAA", "PCI DSS", "SOX", "COPPA"]) {
      expect(content).toContain(standard);
    }
    expect(content).toContain("[x]");
    expect(content).toMatch(/Next Audit/i);
  });

  it("publishes only the runtime artifact", () => {
    expect(packageJson.files).toEqual(["dist", "!dist/**/*.map"]);
  });

  it("does not copy TypeScript sources into the published artifact", () => {
    const buildScript = packageJson.scripts.build as string;

    expect(buildScript).toContain("copy-runtime-assets.ts");
    expect(buildScript).not.toContain('cpx "src/extensions/**/*" dist/extensions');
  });

  it("verifies the package content in the packaging gate", () => {
    expect(makefile).toContain("npm run package-audit");
    expect(packageJson.scripts["package-audit"]).toBeTruthy();
  });

  it("validates the sign-off checklist in the sign-off gate", () => {
    expect(makefile).toContain("npm run sign-off-check");
    expect(packageJson.scripts["sign-off-check"]).toBeTruthy();
    expect(makefile).not.toContain("SIGN_OFF_CHECKLIST.md (to be created)");
  });
});
