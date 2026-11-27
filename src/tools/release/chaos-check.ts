import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getAgentDir } from "@earendil-works/pi-coding-agent";

export interface ChaosScenario {
  name: string;
  args: string[];
  cwd?: string;
  expectedExitCode: number;
  expectStderr: RegExp;
}

export interface ChaosResult {
  scenario: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  passed: boolean;
  failure?: string;
}

const STACK_FRAME_PATTERN = /\n\s+at\s+\S+/;

export function buildScenarios(): ChaosScenario[] {
  return [
    {
      name: "unknown session id",
      args: ["session", "info", "00000000-0000-4000-8000-000000000000"],
      expectedExitCode: 1,
      expectStderr: /No session matching/,
    },
    {
      name: "missing session id argument",
      args: ["session", "info"],
      expectedExitCode: 1,
      expectStderr: /requires a session id/,
    },
    {
      name: "delete without confirmation",
      args: ["session", "delete", "00000000-0000-4000-8000-000000000000"],
      expectedExitCode: 1,
      expectStderr: /--yes/,
    },
    {
      name: "unknown option",
      args: ["--definitely-unknown"],
      expectedExitCode: 1,
      expectStderr: /Unknown option/,
    },
  ];
}

export function evaluateScenario(scenario: ChaosScenario, result: Omit<ChaosResult, "passed" | "failure" | "scenario">): ChaosResult {
  const base = { ...result, scenario: scenario.name };
  if (result.exitCode !== scenario.expectedExitCode) {
    return { ...base, passed: false, failure: `exit code ${result.exitCode}, expected ${scenario.expectedExitCode}` };
  }
  if (!scenario.expectStderr.test(result.stderr)) {
    return { ...base, passed: false, failure: `stderr did not match ${scenario.expectStderr}` };
  }
  if (STACK_FRAME_PATTERN.test(result.stderr)) {
    return { ...base, passed: false, failure: "stderr contains a stack trace" };
  }
  if (scenario.expectedExitCode !== 0 && result.stdout.trim().length > 0) {
    return { ...base, passed: false, failure: "stdout is not empty on a failure path" };
  }
  return { ...base, passed: true };
}

export function runScenario(cliPath: string, scenario: ChaosScenario): ChaosResult {
  const result = spawnSync(process.execPath, [cliPath, ...scenario.args], {
    encoding: "utf8",
    cwd: scenario.cwd,
    timeout: 30_000,
  });
  return evaluateScenario(scenario, {
    exitCode: result.status ?? -1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  });
}

/** Create a project session directory containing a corrupted transcript. */
async function buildCorruptedSessionScenario(): Promise<ChaosScenario[]> {
  const cwd = mkdtempSync(join(tmpdir(), "jf-chaos-"));
  const encoded = `--${cwd.replace(/^[/\\]/, "").replace(/[/\\:]/g, "-")}--`;
  const sessionDir = join(getAgentDir(), "sessions", encoded);
  mkdirSync(sessionDir, { recursive: true });
  writeFileSync(join(sessionDir, "corrupted.jsonl"), "{not json at all\n", "utf8");
  return [
    {
      name: "corrupted session file",
      args: ["session", "list"],
      cwd,
      expectedExitCode: 0,
      expectStderr: /$/,
    },
  ];
}

export async function main(): Promise<number> {
  const root = process.cwd();
  const cliPath = join(root, "dist", "cli.js");
  if (!existsSync(cliPath)) {
    process.stderr.write("❌ dist/cli.js missing – run `npm run build` before the chaos gate\n");
    return 1;
  }
  const scenarios = [...buildScenarios(), ...(await buildCorruptedSessionScenario())];
  const failures: string[] = [];
  for (const scenario of scenarios) {
    const result = runScenario(cliPath, scenario);
    if (result.passed) {
      process.stdout.write(`✓ chaos: ${result.scenario}\n`);
      continue;
    }
    failures.push(`${result.scenario}: ${result.failure}`);
    process.stderr.write(`❌ chaos: ${result.scenario}: ${result.failure}\n`);
  }
  if (failures.length > 0) {
    process.stderr.write(`❌ ${failures.length} chaos scenario(s) failed\n`);
    return 1;
  }
  process.stdout.write(`✓ Chaos check passed (${scenarios.length} fault-injection scenarios)\n`);
  return 0;
}

const invokedDirectly = process.argv[1]?.endsWith("chaos-check.ts") ?? false;
if (invokedDirectly) {
  process.exitCode = await main();
}
