import { describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { main as licenseMain } from "../tools/release/license-check.js";
import { main as configMain } from "../tools/release/config-check.js";
import { main as observabilityMain } from "../tools/release/observability-check.js";
import { main as signOffMain } from "../tools/release/sign-off-check.js";
import { main as stressMain } from "../tools/release/stress-check.js";
import { main as packageAuditMain } from "../tools/release/package-audit.js";
import { main as cliSmokeMain } from "../tools/release/cli-smoke.js";
import { main as chaosMain } from "../tools/release/chaos-check.js";

const root = fileURLToPath(new URL("../..", import.meta.url));
const hasBuild = existsSync(join(root, "dist", "cli.js"));

function tempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

describe("release tool entrypoints", () => {
  it("license check passes for the repository", async () => {
    const originalCwd = process.cwd();
    process.chdir(root);
    try {
      expect(await licenseMain()).toBe(0);
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("config check passes for the repository and fails for a broken manifest", async () => {
    const originalCwd = process.cwd();
    process.chdir(root);
    try {
      expect(await configMain()).toBe(0);
    } finally {
      process.chdir(originalCwd);
    }
    const broken = tempDir("jf-config-");
    writeFileSync(join(broken, "package.json"), JSON.stringify({ name: "x", version: "not-semver" }), "utf8");
    process.chdir(broken);
    try {
      expect(await configMain()).toBe(1);
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("observability check passes for the repository and fails when stdout is polluted", async () => {
    const originalCwd = process.cwd();
    process.chdir(root);
    try {
      expect(await observabilityMain()).toBe(0);
    } finally {
      process.chdir(originalCwd);
    }
    const broken = tempDir("jf-observability-");
    mkdirSync(join(broken, "src"), { recursive: true });
    writeFileSync(join(broken, "src", "logger.ts"), "process.stderr.write('x');\n", "utf8");
    mkdirSync(join(broken, "src", "extensions", "utils"), { recursive: true });
    writeFileSync(join(broken, "src", "extensions", "utils", "logger.ts"), "console.log('x');\n", "utf8");
    process.chdir(broken);
    try {
      expect(await observabilityMain()).toBe(1);
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("sign-off check passes for the checklist and fails without it", async () => {
    const originalCwd = process.cwd();
    process.chdir(root);
    try {
      expect(await signOffMain()).toBe(0);
    } finally {
      process.chdir(originalCwd);
    }
    const empty = tempDir("jf-signoff-");
    process.chdir(empty);
    try {
      expect(await signOffMain()).toBe(1);
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("stress check passes under concurrent load", async () => {
    expect(await stressMain()).toBe(0);
  });

  it("package audit passes for the current manifest", async () => {
    const originalCwd = process.cwd();
    process.chdir(root);
    try {
      expect(await packageAuditMain()).toBe(0);
    } finally {
      process.chdir(originalCwd);
    }
  });

  it.skipIf(!hasBuild)("cli smoke passes against the built CLI", async () => {
    const originalCwd = process.cwd();
    process.chdir(root);
    try {
      expect(await cliSmokeMain("contract")).toBe(0);
    } finally {
      process.chdir(originalCwd);
    }
  }, 60_000);

  it.skipIf(!hasBuild)("chaos check passes against the built CLI", async () => {
    const originalCwd = process.cwd();
    process.chdir(root);
    try {
      expect(await chaosMain()).toBe(0);
    } finally {
      process.chdir(originalCwd);
    }
  }, 60_000);
});
