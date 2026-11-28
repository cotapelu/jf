#!/usr/bin/env node
/**
 * Quality budget gate.
 *
 * The repository standard is "functions ≤ 20 lines" and "cyclomatic
 * complexity ≤ 10". Both rules are enabled as ESLint warnings, so the lint
 * run stays green while the remaining debt stays visible.
 *
 * This gate turns that visibility into a ratchet: the number of violations may
 * shrink, but it must never grow. Every new violation fails the build until
 * the corresponding budget is raised (which has to be a deliberate act).
 *
 * Usage:
 *   npm run quality-budget          # verify against the committed budget
 *   npm run quality-budget -- --update   # rewrite the budget to the current state
 */

import { ESLint } from "eslint";

export interface QualityBudget {
  /** Maximum number of functions above the 20 line limit. */
  maxFunctionLengthViolations: number;
  /** Maximum number of functions above cyclomatic complexity 10. */
  maxComplexityViolations: number;
}

export interface QualityMeasurement {
  functionLengthViolations: number;
  complexityViolations: number;
}

/**
 * Budget of the current state. Lower it whenever debt is paid down; raising
 * it requires an explicit change to this file (and is reviewed like any other
 * code change).
 */
export const QUALITY_BUDGET: QualityBudget = {
  maxFunctionLengthViolations: 131,
  maxComplexityViolations: 25,
};

export const FUNCTION_LENGTH_RULE = "max-lines-per-function";
export const COMPLEXITY_RULE = "complexity";

/** Count the violations of the two budgeted rules across the linted files. */
export async function measureQuality(
  cwd: string = process.cwd(),
  patterns: string[] = ["src/**/*.ts"],
): Promise<QualityMeasurement> {
  const eslint = new ESLint({ cwd });
  return measureWith(eslint, patterns);
}

/** Count the budgeted rules with an already configured ESLint instance. */
export async function measureWith(
  eslint: ESLint,
  patterns: string[],
): Promise<QualityMeasurement> {
  const results = await eslint.lintFiles(patterns);
  return countViolations(results);
}

/** Count the budgeted rules in an already computed ESLint result set. */
export function countViolations(results: ESLint.LintResult[]): QualityMeasurement {
  let functionLengthViolations = 0;
  let complexityViolations = 0;

  for (const result of results) {
    for (const message of result.messages) {
      if (message.ruleId === FUNCTION_LENGTH_RULE) functionLengthViolations += 1;
      if (message.ruleId === COMPLEXITY_RULE) complexityViolations += 1;
    }
  }

  return { functionLengthViolations, complexityViolations };
}

/** Return the names of the budgets that are exceeded by the measurement. */
export function exceededBudgets(
  measurement: QualityMeasurement,
  budget: QualityBudget,
): string[] {
  const exceeded: string[] = [];
  if (measurement.functionLengthViolations > budget.maxFunctionLengthViolations) {
    exceeded.push(
      `function length violations: ${measurement.functionLengthViolations} > ${budget.maxFunctionLengthViolations}`,
    );
  }
  if (measurement.complexityViolations > budget.maxComplexityViolations) {
    exceeded.push(
      `complexity violations: ${measurement.complexityViolations} > ${budget.maxComplexityViolations}`,
    );
  }
  return exceeded;
}

/** Render the budget in the format used by the source file. */
export function renderBudget(budget: QualityBudget): string {
  return [
    `export const QUALITY_BUDGET: QualityBudget = {`,
    `  maxFunctionLengthViolations: ${budget.maxFunctionLengthViolations},`,
    `  maxComplexityViolations: ${budget.maxComplexityViolations},`,
    `};`,
  ].join("\n");
}

/**
 * Entry point of the gate.
 *
 * The measurement can be injected so the decision logic is testable without
 * running the full ESLint analysis.
 */
export async function main(
  argv: string[] = process.argv,
  injected?: QualityMeasurement,
): Promise<void> {
  const measurement = injected ?? (await measureQuality());
  const budget = QUALITY_BUDGET;

  process.stdout.write(
    `Quality budget: function length ${measurement.functionLengthViolations}/${budget.maxFunctionLengthViolations}, ` +
      `complexity ${measurement.complexityViolations}/${budget.maxComplexityViolations}\n`,
  );

  if (argv.includes("--update")) {
    process.stdout.write(
      `Update the budget to:\n${renderBudget({
        maxFunctionLengthViolations: measurement.functionLengthViolations,
        maxComplexityViolations: measurement.complexityViolations,
      })}\n`,
    );
    return;
  }

  const exceeded = exceededBudgets(measurement, budget);
  if (exceeded.length > 0) {
    process.stderr.write("❌ Quality budget exceeded:\n");
    for (const entry of exceeded) process.stderr.write(`  - ${entry}\n`);
    process.stderr.write("Refactor the offending functions or lower the debt before raising the budget.\n");
    process.exitCode = 1;
    return;
  }

  process.stdout.write("✓ Quality budget respected\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
