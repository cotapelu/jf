import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ALLOWED_LICENSE_PATTERNS,
  collectDependencyNames,
  evaluateLicense,
  FORBIDDEN_LICENSE_PATTERNS,
  readPackageLicense,
  scanDependencyLicenses,
} from "../tools/release/license-check.js";
import { validateProjectConfig } from "../tools/release/config-check.js";
import { validateObservability } from "../tools/release/observability-check.js";
import { CLI_CONTRACT, evaluateInvocation, selectSuite, STARTUP_BUDGET_MS } from "../tools/release/cli-smoke.js";
import { buildScenarios, evaluateScenario } from "../tools/release/chaos-check.js";
import { runStressCheck, STRESS_OPERATIONS } from "../tools/release/stress-check.js";

const root = fileURLToPath(new URL("../..", import.meta.url));

describe("license check", () => {
  it("accepts permissive licenses", () => {
    expect(evaluateLicense("pkg", "MIT")).toBeNull();
    expect(evaluateLicense("pkg", "ISC")).toBeNull();
    expect(evaluateLicense("pkg", "Apache-2.0")).toBeNull();
  });

  it("rejects copyleft and unknown licenses", () => {
    expect(evaluateLicense("pkg", "GPL-3.0")?.reason).toContain("copyleft");
    expect(evaluateLicense("pkg", "AGPL-3.0-or-later")?.reason).toContain("copyleft");
    expect(evaluateLicense("pkg", "UNLICENSED")?.reason).toContain("copyleft");
    expect(evaluateLicense("pkg", "")?.reason).toContain("missing");
    expect(evaluateLicense("pkg", "Weird-1.0")?.reason).toContain("unrecognized");
  });

  it("scans every dependency of the manifest", () => {
    const names = collectDependencyNames({ dependencies: { a: "1" }, devDependencies: { b: "2" } });
    expect(names).toEqual(["a", "b"]);
    const findings = scanDependencyLicenses(names, (name) => (name === "a" ? "MIT" : "GPL-3.0"));
    expect(findings).toHaveLength(1);
    expect(findings[0].package).toBe("b");
  });

  it("reads the license of an installed package", () => {
    const path = join(root, "node_modules", "yaml", "package.json");
    expect(readPackageLicense(path)).toMatch(/ISC/i);
    expect(readPackageLicense(join(root, "node_modules", "does-not-exist", "package.json"))).toBe("");
  });

  it("keeps the pattern lists non-empty", () => {
    expect(FORBIDDEN_LICENSE_PATTERNS.length).toBeGreaterThan(0);
    expect(ALLOWED_LICENSE_PATTERNS.length).toBeGreaterThan(0);
  });
});

describe("config check", () => {
  it("accepts the current repository configuration", () => {
    expect(validateProjectConfig(root)).toEqual([]);
  });
});

describe("observability check", () => {
  it("accepts the current repository observability setup", () => {
    expect(validateObservability(root)).toEqual([]);
  });
});

describe("cli smoke contract", () => {
  it("selects suites", () => {
    expect(selectSuite(CLI_CONTRACT, "contract").length).toBeGreaterThan(0);
    expect(selectSuite(CLI_CONTRACT, "integration").every((item) => item.suite === "integration")).toBe(true);
    expect(selectSuite(CLI_CONTRACT, undefined)).toHaveLength(CLI_CONTRACT.length);
  });

  it("accepts a matching invocation", () => {
    const invocation = { args: ["--help"], suite: "contract" as const, expectedExitCode: 0, expectStdout: /help/ };
    const result = evaluateInvocation(invocation, { exitCode: 0, stdout: "help", stderr: "", durationMs: 10 });
    expect(result.passed).toBe(true);
  });

  it("rejects a wrong exit code, wrong output and a slow start", () => {
    const invocation = { args: ["--help"], suite: "contract" as const, expectedExitCode: 0, expectStdout: /help/ };
    expect(evaluateInvocation(invocation, { exitCode: 1, stdout: "help", stderr: "", durationMs: 1 }).passed).toBe(false);
    expect(evaluateInvocation(invocation, { exitCode: 0, stdout: "other", stderr: "", durationMs: 1 }).passed).toBe(false);
    const budgeted = { ...invocation, enforceBudget: true };
    expect(
      evaluateInvocation(budgeted, { exitCode: 0, stdout: "help", stderr: "", durationMs: STARTUP_BUDGET_MS + 1 }).passed,
    ).toBe(false);
  });
});

describe("chaos scenarios", () => {
  it("rejects a failure path that leaks a stack trace or stdout", () => {
    const scenario = buildScenarios()[0];
    const stackTrace = evaluateScenario(scenario, {
      exitCode: scenario.expectedExitCode,
      stdout: "",
      stderr: "No session matching 'x'.\n    at foo (/tmp/a.js:1:1)",
    });
    expect(stackTrace.passed).toBe(false);
    const stdoutLeak = evaluateScenario(scenario, {
      exitCode: scenario.expectedExitCode,
      stdout: "unexpected",
      stderr: "No session matching 'x'.",
    });
    expect(stdoutLeak.passed).toBe(false);
  });

  it("accepts a clean failure", () => {
    const scenario = buildScenarios()[0];
    const result = evaluateScenario(scenario, {
      exitCode: scenario.expectedExitCode,
      stdout: "",
      stderr: "No session matching 'x'.",
    });
    expect(result.passed).toBe(true);
  });
});

describe("stress check", () => {
  it("keeps the registry consistent under concurrent load", async () => {
    const result = await runStressCheck(100);
    expect(result.passed).toBe(true);
    expect(result.registered).toBe(100);
    expect(result.listed).toBe(100);
    expect(result.duplicates).toBe(0);
    expect(STRESS_OPERATIONS).toBeGreaterThan(100);
  });
});
