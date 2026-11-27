import { access, copyFile, mkdir, readdir } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";

export const SOURCE_ROOTS = ["src/extensions", "src/tools/skills/skills-md"];
export const RUNTIME_EXTENSIONS = new Set([".md", ".json", ".js"]);

export function isRuntimeAsset(filePath: string): boolean {
  return RUNTIME_EXTENSIONS.has(extname(filePath).toLowerCase());
}

export function targetPathFor(filePath: string, sourceRoot = "src"): string {
  return join("dist", relative(sourceRoot, filePath));
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function hasTypeScriptSibling(filePath: string): Promise<boolean> {
  return pathExists(filePath.replace(/\.js$/i, ".ts"));
}

async function collectFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

export async function collectRuntimeAssets(
  roots: string[] = SOURCE_ROOTS,
): Promise<{ copy: string[]; skipped: string[] }> {
  const copy: string[] = [];
  const skipped: string[] = [];
  for (const root of roots) {
    if (!(await pathExists(root))) continue;
    for (const file of await collectFiles(root)) {
      if (!isRuntimeAsset(file)) {
        skipped.push(file);
        continue;
      }
      if (extname(file).toLowerCase() === ".js" && (await hasTypeScriptSibling(file))) {
        skipped.push(file);
        continue;
      }
      copy.push(file);
    }
  }
  return { copy, skipped };
}

export async function copyRuntimeAssets(roots: string[] = SOURCE_ROOTS): Promise<number> {
  const { copy } = await collectRuntimeAssets(roots);
  for (const file of copy) {
    const target = targetPathFor(file);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(file, target);
  }
  process.stdout.write(`✓ Copied ${copy.length} runtime asset(s) into dist/\n`);
  return copy.length;
}

const invokedDirectly = process.argv[1]?.endsWith("copy-runtime-assets.ts") ?? false;
if (invokedDirectly) {
  await copyRuntimeAssets();
}
