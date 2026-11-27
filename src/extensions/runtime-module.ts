import { existsSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";

/**
 * Resolve a module path for runtime import.
 *
 * Extension manifests and command registries reference TypeScript sources
 * (`capabilities/foo.ts`). During development the source is used as-is (tsx /
 * Node type stripping). In a published package only the compiled JavaScript is
 * shipped, so the compiled sibling is used when the source is absent.
 */
export function resolveRuntimeModulePath(modulePath: string): string {
  if (extname(modulePath) !== ".ts") {
    return modulePath;
  }
  if (existsSync(modulePath)) {
    return modulePath;
  }
  const compiledPath = join(dirname(modulePath), `${basename(modulePath, ".ts")}.js`);
  return existsSync(compiledPath) ? compiledPath : modulePath;
}
