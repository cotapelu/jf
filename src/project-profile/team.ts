/**
 * Team detection: git history, CODEOWNERS, pull request volume.
 */

import { promises as fs } from 'node:fs';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { logger } from '../logger.js';
import type { Evidence } from './types.js';

const execAsync = promisify(exec);

/** Raw team counters used for the classification. */
interface TeamEvidence {
  authorCount: number;
  commitCount: number;
  prCount: number;
  codeowners: boolean;
}

async function countWith(cwd: string, command: string): Promise<number> {
  const { stdout } = await execAsync(command, { cwd });
  return parseInt(stdout.trim(), 10) || 0;
}

/** Number of distinct authors in the last 30 days (at least one). */
function countAuthors(cwd: string): Promise<number> {
  return countWith(cwd, 'git shortlog -sne --all --since="30 days ago" 2>/dev/null | wc -l');
}

/** Number of commits in the last 30 days. */
function countCommits(cwd: string): Promise<number> {
  return countWith(cwd, 'git log --oneline --since="30 days ago" 2>/dev/null | wc -l');
}

/** Number of pull request branches, used as a proxy. */
function countPullRequests(cwd: string): Promise<number> {
  return countWith(
    cwd,
    'git branch -r 2>/dev/null | grep -E "(origin/PR-|origin/pull/)" | wc -l',
  );
}

/** Whether the repository has a CODEOWNERS file. */
async function hasCodeowners(cwd: string): Promise<boolean> {
  try {
    await fs.access(path.join(cwd, 'CODEOWNERS'), fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/** Collect the team evidence. */
async function collectTeamEvidence(cwd: string, evidence: Evidence): Promise<TeamEvidence> {
  const authorCount = (await countAuthors(cwd)) || 1;
  const commitCount = await countCommits(cwd);
  const prCount = await countPullRequests(cwd);
  const codeowners = await hasCodeowners(cwd);

  evidence.authorCount30d = authorCount;
  evidence.commits30d = commitCount;
  evidence.prCountEstimate = prCount;
  evidence.hasCODEOWNERS = codeowners;

  return { authorCount, commitCount, prCount, codeowners };
}

/** Detect the team category of the project. */
export async function detectTeam(
  cwd: string,
  evidence: Evidence,
): Promise<'solo' | 'small' | 'large-org'> {
  try {
    const team = await collectTeamEvidence(cwd, evidence);
    // A review process (CODEOWNERS, many pull requests, many authors) is a
    // stronger signal than the author count, which is unreliable outside a
    // git repository.
    if (team.authorCount > 10 || team.prCount > 20 || team.codeowners) return 'large-org';
    if (team.authorCount === 1 && team.commitCount < 100) return 'solo';
    return 'small';
  } catch (error) {
    logger.warn('[ProjectProfile] Team detection failed', { error: String(error) });
    return 'small';
  }
}
