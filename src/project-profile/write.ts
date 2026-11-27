/**
 * Persisting the detected profile to `docs/PROJECT_PROFILE.md`.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { logger } from '../logger.js';
import { generateMarkdown } from './markdown.js';
import type { ProjectProfile } from './types.js';

/** Write the profile to `docs/PROJECT_PROFILE.md`. */
export async function writeProjectProfile(profile: ProjectProfile): Promise<void> {
  const docsDir = path.resolve(process.cwd(), 'docs');
  await fs.mkdir(docsDir, { recursive: true });

  const content = generateMarkdown(profile);
  await fs.writeFile(path.join(docsDir, 'PROJECT_PROFILE.md'), content, 'utf-8');
  logger.info('Profile written to docs/PROJECT_PROFILE.md');
}
