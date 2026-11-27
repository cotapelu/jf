/**
 * Manual override of the detected profile.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ProjectProfile } from './types.js';

/** Very simple YAML parser for the override (key: value pairs). */
function parseYaml(yamlStr: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of yamlStr.split('\n')) {
    const match = line.match(/^(\w+):\s*(.+)$/);
    if (match) result[match[1]] = match[2].toLowerCase();
  }
  return result;
}

/** Extract the override block, either from front matter or from the whole file. */
function extractOverrideBlock(content: string): string | null {
  const frontMatter = content.match(/^---\n([\s\S]*?)\n---/);
  if (frontMatter) return frontMatter[1];
  return /^(\w+):\s*(.+)$/m.test(content) ? content : null;
}

/** Load the manual override if one exists. */
export async function loadOverride(cwd: string): Promise<Partial<ProjectProfile> | null> {
  const overridePath = path.join(cwd, 'docs', 'PROJECT_PROFILE_OVERRIDE.md');
  try {
    const content = await fs.readFile(overridePath, 'utf-8');
    const block = extractOverrideBlock(content);
    if (!block) return null;
    return parseYaml(block);
  } catch {
    return null;
  }
}
