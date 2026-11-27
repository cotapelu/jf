/**
 * Detection of the project profile that runs at startup.
 */

import { detectSize } from './size.js';
import { detectRisk } from './risk.js';
import { detectDeployment } from './deployment.js';
import { detectTeam } from './team.js';
import type { Evidence, ProjectProfile } from './types.js';

/** Run every detector and collect the evidence. */
export async function detectProjectProfile(cwd: string): Promise<ProjectProfile> {
  const evidence: Evidence = {};

  const size = await detectSize(cwd, evidence);
  const risk = await detectRisk(cwd, evidence);
  const deployment = await detectDeployment(cwd, evidence);
  const team = await detectTeam(cwd, evidence);

  return { size, risk, deployment, team, evidence };
}
