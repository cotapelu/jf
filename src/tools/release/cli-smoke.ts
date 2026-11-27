import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export type CliSuite = "contract" | "integration" | "performance";

export interface CliInvocation {
  args: string[];
  suite: CliSuite;
  expectedExitCode: number;
  expectStdout: RegExp;
  expectStderr?: RegExp;
  /** Enforce the startup budget (only meaningful for the performance suite). */
  enforceBudget?: boolean;
}

export interface CliInvocationResult {
  args: string[];
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  passed: boolean;
  failure?: string;
}

/**
 * Startup budget for a non-interactive CLI invocation. The measured baseline on
 * the development machine is ~1.2 s; the budget leaves headroom for a loaded
 * build machine while still catching a regression that doubles the startup.
 */
export const STARTUP_BUDGET_MS = 3000;

export const CLI_CONTRACT: CliInvocation[] = [
  { args: ["--help"], suite: "contract", expectedExitCode: 0, expectStdout: /jf - Pi coding agent/ },
  { args: ["--version"], suite: "contract", expectedExitCode: 0, expectStdout: /\d+\.\d+\.\d+/ },
  { args: ["--bogus"], suite: "contract", expectedExitCode: 1, expectStdout: /^$/, expectStderr: /Unknown option/ },
  { args: ["session", "list"], suite: "integration", expectedExitCode: 0, expectStdout: /Sessions in|No sessions found/ },
  { args: ["--help"], suite: "performance", expectedExitCode: 0, expectStdout: /jf - Pi coding agent/, enforceBudget: true },
];

/** Select the invocations of a suite; without a suite every invocation runs. */
export function selectSuite(invocations: CliInvocation[], suite?: string): CliInvocation[] {
  if (!suite) {
    return invocations;
  }
  return invocations.filter((invocation) => invocation.suite === suite);
}

export function evaluateInvocation(invocation: CliInvocation, result: Omit<CliInvocationResult, "passed" | "failure" | "args">): CliInvocationResult {
  const base = { ...result, args: invocation.args };
  if (result.exitCode !== invocation.expectedExitCode) {
    return { ...base, passed: false, failure: `exit code ${result.exitCode}, expected ${invocation.expectedExitCode}` };
  }
  if (!invocation.expectStdout.test(result.stdout)) {
    return { ...base, passed: false, failure: `stdout did not match ${invocation.expectStdout}` };
  }
  if (invocation.expectStderr && !invocation.expectStderr.test(result.stderr)) {
    return { ...base, passed: false, failure: `stderr did not match ${invocation.expectStderr}` };
  }
  if (invocation.enforceBudget && result.durationMs > STARTUP_BUDGET_MS) {
    return { ...base, passed: false, failure: `startup took ${result.durationMs}ms (budget ${STARTUP_BUDGET_MS}ms)` };
  }
  return { ...base, passed: true };
}

export function runCliInvocation(cliPath: string, invocation: CliInvocation): CliInvocationResult {
  const started = Date.now();
  const result = spawnSync(process.execPath, [cliPath, ...invocation.args], {
    encoding: "utf8",
    timeout: 30_000,
  });
  const durationMs = Date.now() - started;
  return evaluateInvocation(invocation, {
    exitCode: result.status ?? -1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    durationMs,
  });
}

export async function main(suite?: string): Promise<number> {
  const root = process.cwd();
  const cliPath = join(root, "dist", "cli.js");
  if (!existsSync(cliPath)) {
    process.stderr.write("❌ dist/cli.js missing – run `npm run build` before the integration gate\n");
    return 1;
  }
  const requested = suite ?? process.argv.find((argument) => argument.startsWith("--suite="))?.split("=")[1];
  const invocations = selectSuite(CLI_CONTRACT, requested);
  if (invocations.length === 0) {
    process.stderr.write(`❌ Unknown suite '${requested}' (expected contract, integration or performance)\n`);
    return 1;
  }
  const failures: string[] = [];
  let slowest = 0;
  for (const invocation of invocations) {
    const result = runCliInvocation(cliPath, invocation);
    slowest = Math.max(slowest, result.durationMs);
    if (result.passed) {
      process.stdout.write(`✓ jf ${invocation.args.join(" ")} (${result.durationMs}ms)\n`);
      continue;
    }
    failures.push(`jf ${invocation.args.join(" ")}: ${result.failure}`);
    process.stderr.write(`❌ jf ${invocation.args.join(" ")}: ${result.failure}\n`);
  }
  if (failures.length > 0) {
    process.stderr.write(`❌ ${failures.length} CLI contract violation(s)\n`);
    return 1;
  }
  process.stdout.write(`✓ CLI contract verified (${invocations.length} invocations, slowest ${slowest}ms)\n`);
  return 0;
}

const invokedDirectly = process.argv[1]?.endsWith("cli-smoke.ts") ?? false;
if (invokedDirectly) {
  process.exitCode = await main();
}
