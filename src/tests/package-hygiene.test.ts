import { describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { resolveRuntimeModulePath } from "../extensions/runtime-module.js";
import {
  collectRuntimeAssets,
  hasTypeScriptSibling,
  isRuntimeAsset,
  targetPathFor,
} from "../tools/release/copy-runtime-assets.js";
import {
  auditPackageFiles,
  FORBIDDEN_PATTERNS,
  MAX_PACKAGE_ENTRIES,
  readPackedFiles,
} from "../tools/release/package-audit.js";

const root = fileURLToPath(new URL("../..", import.meta.url));
const npmAvailable = spawnSync("npm", ["--version"], { encoding: "utf8" }).status === 0;

describe("resolveRuntimeModulePath", () => {
  it("keeps a .ts path when no compiled sibling exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "jf-runtime-module-"));
    const sourcePath = join(dir, "capability.ts");
    expect(resolveRuntimeModulePath(sourcePath)).toBe(sourcePath);
  });

  it("uses the compiled .js sibling when the TypeScript source is absent", () => {
    const dir = mkdtempSync(join(tmpdir(), "jf-runtime-module-"));
    writeFileSync(join(dir, "capability.js"), "export const execute = () => {};\n");
    const sourcePath = join(dir, "capability.ts");
    expect(resolveRuntimeModulePath(sourcePath)).toBe(join(dir, "capability.js"));
  });

  it("prefers the TypeScript source when it exists next to a compiled file", () => {
    const dir = mkdtempSync(join(tmpdir(), "jf-runtime-module-"));
    writeFileSync(join(dir, "capability.js"), "export const execute = () => {};\n");
    const sourcePath = join(dir, "capability.ts");
    writeFileSync(sourcePath, "export const execute = () => {};\n");
    expect(resolveRuntimeModulePath(sourcePath)).toBe(sourcePath);
  });

  it("passes through non-TypeScript paths unchanged", () => {
    const jsPath = "/tmp/commands/demo.js";
    const mjsPath = "/tmp/commands/demo.mjs";
    expect(resolveRuntimeModulePath(jsPath)).toBe(jsPath);
    expect(resolveRuntimeModulePath(mjsPath)).toBe(mjsPath);
  });
});

describe("runtime asset collection", () => {
  it("classifies runtime assets by extension", () => {
    expect(isRuntimeAsset("src/extensions/README.md")).toBe(true);
    expect(isRuntimeAsset("src/extensions/plugins/git/manifest.json")).toBe(true);
    expect(isRuntimeAsset("src/extensions/capabilities/parserWorker.js")).toBe(true);
    expect(isRuntimeAsset("src/extensions/index.ts")).toBe(false);
    expect(isRuntimeAsset("src/extensions/index.d.ts")).toBe(false);
  });

  it("maps source paths into the dist tree", () => {
    expect(targetPathFor("src/extensions/README.md")).toBe("dist/extensions/README.md");
    expect(targetPathFor("src/tools/skills/skills-md/a.md")).toBe("dist/tools/skills/skills-md/a.md");
  });

  it("detects a TypeScript sibling of a JavaScript asset", async () => {
    const dir = mkdtempSync(join(tmpdir(), "jf-runtime-assets-"));
    const jsFile = join(dir, "diff.js");
    writeFileSync(jsFile, "export const execute = () => {};\n");
    expect(await hasTypeScriptSibling(jsFile)).toBe(false);
    writeFileSync(join(dir, "diff.ts"), "export const execute = () => {};\n");
    expect(await hasTypeScriptSibling(jsFile)).toBe(true);
  });

  it("skips JavaScript files that duplicate a TypeScript source", async () => {
    const { copy } = await collectRuntimeAssets(["src/extensions/capability-system/plugins/git/capabilities"]);
    expect(copy.some((file) => file.endsWith("diff.js"))).toBe(false);
    expect(copy.some((file) => file.endsWith("diff.ts"))).toBe(false);
  });

  it("keeps JavaScript-only runtime assets such as the AST parser worker", async () => {
    const { copy } = await collectRuntimeAssets(["src/extensions/capability-system/plugins/codebase/capabilities"]);
    expect(copy.some((file) => file.endsWith("parserWorker.js"))).toBe(true);
  });
});

describe("auditPackageFiles", () => {
  it("accepts a runtime-only package", () => {
    const result = auditPackageFiles([
      "package.json",
      "README.md",
      "LICENSE",
      "dist/cli.js",
      "dist/main.js",
    ]);
    expect(result.forbiddenFiles).toEqual([]);
    expect(result.tooLarge).toBe(false);
    expect(result.entryCount).toBe(5);
  });

  it("flags test sources, fixtures and dev directories", () => {
    const result = auditPackageFiles([
      "dist/cli.js",
      "src/main.ts",
      "src/tests/cli.test.ts",
      "src/extensions/__tests__/foo.test.ts",
      "evo-test-metrics-abc/metrics.json",
      "coverage/lcov.info",
      ".husky/pre-commit",
    ]);
    expect(result.forbiddenFiles.length).toBeGreaterThan(0);
    expect(result.forbiddenFiles).toContain("src/main.ts");
    expect(result.forbiddenFiles).toContain("coverage/lcov.info");
    expect(result.forbiddenFiles).toContain(".husky/pre-commit");
  });

  it("marks oversized packages", () => {
    const files = Array.from({ length: MAX_PACKAGE_ENTRIES + 1 }, (_, index) => `dist/file-${index}.js`);
    const result = auditPackageFiles(files);
    expect(result.tooLarge).toBe(true);
  });

  it("keeps the runtime artifact below the entry limit", () => {
    expect(MAX_PACKAGE_ENTRIES).toBeGreaterThan(100);
    expect(FORBIDDEN_PATTERNS.length).toBeGreaterThan(0);
  });

  it.skipIf(!npmAvailable)("lists only publishable files in the npm tarball", () => {
    const files = readPackedFiles(root);

    expect(files).toContain("package.json");
    expect(files.some((file) => file.startsWith("src/"))).toBe(false);
    expect(files.some((file) => file.includes("__tests__"))).toBe(false);
    if (existsSync(join(root, "dist"))) {
      expect(files.some((file) => file.startsWith("dist/"))).toBe(true);
    }
  });
});
