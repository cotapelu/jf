/**
 * Size detection: LOC, files, tests, dependencies.
 */

import { promises as fs } from 'node:fs';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { logger } from '../logger.js';
import type { Evidence } from './types.js';

const execAsync = promisify(exec);

async function countWith(cwd: string, command: string): Promise<number> {
  const { stdout } = await execAsync(command, { cwd });
  return parseInt(stdout.trim(), 10) || 0;
}

/** Number of TypeScript/JavaScript files below `src`. */
function countFiles(cwd: string): Promise<number> {
  return countWith(cwd, 'find src -type f \\( -name "*.ts" -o -name "*.js" \\) 2>/dev/null | wc -l');
}

/** Number of lines of code below `src`. */
function countLines(cwd: string): Promise<number> {
  return countWith(
    cwd,
    'find src -type f \\( -name "*.ts" -o -name "*.js" \\) -exec cat {} + 2>/dev/null | wc -l',
  );
}

/** Number of test files below `src`. */
function countTests(cwd: string): Promise<number> {
  return countWith(
    cwd,
    'find src -type f \\( -name "*.test.*" -o -name "*.spec.*" \\) 2>/dev/null | wc -l',
  );
}

/** Number of direct and development dependencies. */
async function countDependencies(cwd: string): Promise<number> {
  try {
    const pkg = JSON.parse(await fs.readFile(path.join(cwd, 'package.json'), 'utf-8'));
    return Object.keys(pkg.dependencies || {}).length + Object.keys(pkg.devDependencies || {}).length;
  } catch {
    return 0;
  }
}

/** Classify the project size from the collected counters. */
function classify(loc: number, files: number, tests: number, deps: number): 'small' | 'medium' | 'large' {
  if (loc < 10_000 && files < 100 && tests < 50 && deps < 20) return 'small';
  if (loc > 100_000 || files > 500 || tests > 200 || deps > 50) return 'large';
  return 'medium';
}

/** Detect the size category of the project. */
export async function detectSize(cwd: string, evidence: Evidence): Promise<'small' | 'medium' | 'large'> {
  try {
    const fileCount = await countFiles(cwd);
    const loc = await countLines(cwd);
    const testCount = await countTests(cwd);
    const dependencyCount = await countDependencies(cwd);

    evidence.fileCount = fileCount;
    evidence.loc = loc;
    evidence.testCount = testCount;
    evidence.dependencyCount = dependencyCount;

    return classify(loc, fileCount, testCount, dependencyCount);
  } catch (error) {
    logger.warn('[ProjectProfile] Size detection failed', { error: String(error) });
    return 'medium';
  }
}
