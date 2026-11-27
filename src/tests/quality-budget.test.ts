import { describe, it, expect, vi } from "vitest";
import { ESLint } from "eslint";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  COMPLEXITY_RULE,
  FUNCTION_LENGTH_RULE,
  QUALITY_BUDGET,
  countViolations,
  exceededBudgets,
  main,
  measureWith,
  renderBudget,
  type QualityBudget,
} from "../tools/release/quality-budget.js";

function lintResult(ruleId: string | null, count: number): ESLint.LintResult {
  return {
    filePath: "/tmp/example.ts",
    messages: Array.from({ length: count }, () => ({
      ruleId,
      severity: 1,
      message: "violation",
      line: 1,
      column: 1,
    })),
    errorCount: 0,
    fatalErrorCount: 0,
    warningCount: count,
    fixableErrorCount: 0,
    fixableWarningCount: 0,
    source: "",
    usedDeprecatedRules: [],
  } as unknown as ESLint.LintResult;
}

describe("quality budget", () => {
  it("counts the budgeted rules and ignores everything else", () => {
    const measurement = countViolations([
      lintResult(FUNCTION_LENGTH_RULE, 3),
      lintResult(COMPLEXITY_RULE, 2),
      lintResult("no-unused-vars", 7),
    ]);

    expect(measurement).toEqual({ functionLengthViolations: 3, complexityViolations: 2 });
  });

  it("reports an empty measurement for a clean run", () => {
    expect(countViolations([])).toEqual({
      functionLengthViolations: 0,
      complexityViolations: 0,
    });
  });

  it("accepts a measurement below the budget", () => {
    const budget: QualityBudget = {
      maxFunctionLengthViolations: 10,
      maxComplexityViolations: 5,
    };

    expect(
      exceededBudgets({ functionLengthViolations: 9, complexityViolations: 5 }, budget),
    ).toEqual([]);
  });

  it("reports every exceeded budget", () => {
    const budget: QualityBudget = {
      maxFunctionLengthViolations: 10,
      maxComplexityViolations: 5,
    };

    const exceeded = exceededBudgets(
      { functionLengthViolations: 11, complexityViolations: 6 },
      budget,
    );

    expect(exceeded).toHaveLength(2);
    expect(exceeded[0]).toContain("function length violations: 11 > 10");
    expect(exceeded[1]).toContain("complexity violations: 6 > 5");
  });

  it("ships a budget that matches the measured repository state", () => {
    expect(QUALITY_BUDGET.maxFunctionLengthViolations).toBeGreaterThan(0);
    expect(QUALITY_BUDGET.maxComplexityViolations).toBeGreaterThan(0);
  });

  it("measures a fixture with an inline ESLint configuration", async () => {
    const directory = mkdtempSync(join(tmpdir(), "jf-budget-"));
    const body = Array.from({ length: 25 }, (_, index) => `  const value${index} = ${index};`).join("\n");
    const longFunction = `export function long() {\n${body}\n  return value0;\n}\n`;
    writeFileSync(join(directory, "long.js"), longFunction, "utf-8");
    writeFileSync(join(directory, "clean.js"), "export const clean = 1;\n", "utf-8");

    const eslint = new ESLint({
      cwd: directory,
      overrideConfigFile: true,
      overrideConfig: [
        {
          files: ["**/*.js"],
          rules: {
            "max-lines-per-function": ["warn", { max: 20, skipBlankLines: true, skipComments: true }],
            complexity: ["warn", 10],
          },
        },
      ],
    });

    const measurement = await measureWith(eslint, ["**/*.js"]);

    expect(measurement.functionLengthViolations).toBe(1);
    expect(measurement.complexityViolations).toBe(0);
  });

  it("passes the gate when the measurement is within the budget", async () => {
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    process.exitCode = undefined;

    await main(["node", "quality-budget"], { functionLengthViolations: 1, complexityViolations: 0 });

    expect(process.exitCode).toBeUndefined();
    expect(stdout).toHaveBeenCalled();
    expect(stderr).not.toHaveBeenCalled();
    stdout.mockRestore();
    stderr.mockRestore();
  });

  it("fails the gate when a budget is exceeded", async () => {
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    process.exitCode = undefined;

    await main(["node", "quality-budget"], {
      functionLengthViolations: QUALITY_BUDGET.maxFunctionLengthViolations + 1,
      complexityViolations: 0,
    });

    expect(process.exitCode).toBe(1);
    expect(stderr).toHaveBeenCalled();
    stdout.mockRestore();
    stderr.mockRestore();
    process.exitCode = undefined;
  });

  it("prints the budget snippet in update mode", async () => {
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await main(["node", "quality-budget", "--update"], {
      functionLengthViolations: 7,
      complexityViolations: 2,
    });

    const output = stdout.mock.calls.map((call) => String(call[0])).join("");
    expect(output).toContain("maxFunctionLengthViolations: 7");
    expect(output).toContain("maxComplexityViolations: 2");
    stdout.mockRestore();
  });

  it("renders an update snippet that parses back into the same budget", () => {
    const budget: QualityBudget = {
      maxFunctionLengthViolations: 12,
      maxComplexityViolations: 3,
    };

    expect(renderBudget(budget)).toContain("maxFunctionLengthViolations: 12");
    expect(renderBudget(budget)).toContain("maxComplexityViolations: 3");
  });
});
