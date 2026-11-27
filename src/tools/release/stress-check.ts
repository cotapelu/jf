import { SessionRegistry } from "../../tools/session/registry.js";

export interface StressResult {
  operations: number;
  registered: number;
  listed: number;
  duplicates: number;
  durationMs: number;
  passed: boolean;
  failure?: string;
}

/** Load budget for the concurrent registry stress run. */
export const STRESS_BUDGET_MS = 5000;

/** Minimum number of concurrent operations expected to complete. */
export const STRESS_OPERATIONS = 500;

function fakeSession(id: string): never {
  return { sessionFile: `/tmp/jf-stress-${id}.jsonl` } as never;
}

/**
 * Exercise the session registry with concurrent registrations, updates and reads.
 * The registry is a shared-state component, so a lost update or duplicated id
 * would surface here as an inconsistent count.
 */
export async function runStressCheck(operations = STRESS_OPERATIONS): Promise<StressResult> {
  const registry = new SessionRegistry({ maxHistoryEntries: operations * 2 });
  const started = Date.now();
  const registrations = Array.from({ length: operations }, (_, index) =>
    Promise.resolve().then(() => registry.register(fakeSession(`stress-${index}`), { name: `stress-${index}` })),
  );
  const registered = await Promise.all(registrations);
  const ids = new Set(registered.map((entry) => entry.id));
  const updates = await Promise.all(
    registered.slice(0, Math.floor(operations / 2)).map((entry) =>
      Promise.resolve().then(() => registry.update(entry.id, { tags: ["stress"] })),
    ),
  );
  const listed = registry.list();
  const durationMs = Date.now() - started;
  const duplicates = operations - ids.size;
  const result: StressResult = {
    operations,
    registered: registered.length,
    listed: listed.length,
    duplicates,
    durationMs,
    passed: true,
  };
  if (duplicates > 0) {
    return { ...result, passed: false, failure: `${duplicates} duplicated session id(s)` };
  }
  if (listed.length !== operations) {
    return { ...result, passed: false, failure: `registry holds ${listed.length} sessions, expected ${operations}` };
  }
  if (updates.some((entry) => entry === null)) {
    return { ...result, passed: false, failure: "an update was lost" };
  }
  if (durationMs > STRESS_BUDGET_MS) {
    return { ...result, passed: false, failure: `stress run took ${durationMs}ms (budget ${STRESS_BUDGET_MS}ms)` };
  }
  return result;
}

export async function main(): Promise<number> {
  const result = await runStressCheck();
  if (!result.passed) {
    process.stderr.write(`❌ Stress check failed: ${result.failure}\n`);
    return 1;
  }
  process.stdout.write(
    `✓ Stress check passed (${result.operations} concurrent registrations, ${result.listed} listed, ${result.durationMs}ms)\n`,
  );
  return 0;
}

const invokedDirectly = process.argv[1]?.endsWith("stress-check.ts") ?? false;
if (invokedDirectly) {
  process.exitCode = await main();
}
