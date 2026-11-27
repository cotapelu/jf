/**
 * Risk detection: keyword scanning in the repository.
 */

import { promises as fs } from 'node:fs';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { logger } from '../logger.js';
import type { Evidence } from './types.js';

const execAsync = promisify(exec);

const RISK_KEYWORDS = {
  high: [
    'payment', 'card', 'billing', 'credit', 'cvv', 'pan',
    'health', 'medical', 'patient', 'phi', 'hipaa',
    'gdpr', 'pii', 'ssn', 'personal data', 'data protection',
    'pci', 'dss', 'soc2', 'sox', 'compliance', 'audit'
  ],
  medium: [
    'api', 'public', 'customer-facing', 'production', 'service',
    'webhook', 'oauth', 'jwt', 'authentication', 'authorization'
  ],
  low: [
    'internal tool', 'admin panel', 'prototype', 'poc', 'demo',
    'proof of concept', 'internal only', 'localhost'
  ],
};

/** Escape the regular expression meta characters of a keyword. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Result of a keyword scan. */
interface KeywordScan {
  count: number;
  /** True when the scan itself failed (for example outside a git repository). */
  failed: boolean;
}

/** Count the repository lines that match the keyword pattern. */
async function countMatches(cwd: string, words: string[]): Promise<KeywordScan> {
  const pattern = words.map(escapeRegex).join('|');
  try {
    const { stdout } = await execAsync(
      `git grep -i -E '${pattern}' -- . ':!node_modules' ':!dist' ':!.git' 2>/dev/null`,
      { cwd, shell: '/bin/bash' }
    );
    return { count: stdout.split('\n').filter((line) => line.trim().length > 0).length, failed: false };
  } catch (error) {
    // Exit code 1 means "no match"; any other code is a real failure.
    const code = (error as { code?: number }).code;
    return { count: 0, failed: code !== 1 };
  }
}

/** Fallback used when the keyword scan itself fails. */
async function detectRiskFallback(cwd: string): Promise<'high' | 'medium'> {
  try {
    await fs.access(path.join(cwd, 'docs', 'COMPLIANCE.md'));
    return 'high';
  } catch {
    return 'medium';
  }
}

/** Detect the risk category of the project. */
export async function detectRisk(cwd: string, evidence: Evidence): Promise<'low' | 'medium' | 'high'> {
  try {
    const counts: Record<string, number> = {};
    let scanFailed = false;
    for (const [level, words] of Object.entries(RISK_KEYWORDS)) {
      const scan = await countMatches(cwd, words);
      counts[level] = scan.count;
      scanFailed = scanFailed || scan.failed;
    }
    evidence.riskKeywordCounts = counts;

    if (scanFailed) {
      logger.warn('[ProjectProfile] Risk keyword scan failed, using the conservative fallback');
      return detectRiskFallback(cwd);
    }
    if (counts.high > 0) return 'high';
    if (counts.medium > 0) return 'medium';
    return 'low';
  } catch (error) {
    logger.warn('[ProjectProfile] Risk detection failed', { error: String(error) });
    return detectRiskFallback(cwd);
  }
}
