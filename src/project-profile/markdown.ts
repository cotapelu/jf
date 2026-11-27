/**
 * Markdown report of the detected project profile.
 */

import { adaptQualityConfig } from './quality-config.js';
import type { ProjectProfile } from './types.js';

/** Size section of the report. */
function sizeSection(profile: ProjectProfile): string {
  const { evidence } = profile;
  return `## Size
- Category: **${profile.size.toUpperCase()}**
- Evidence:
  - LOC: ${evidence.loc ?? 'N/A'}
  - Files: ${evidence.fileCount ?? 'N/A'}
  - Tests: ${evidence.testCount ?? 'N/A'}
  - Dependencies: ${evidence.dependencyCount ?? 'N/A'}
`;
}

/** Risk section of the report. */
function riskSection(profile: ProjectProfile): string {
  const counts = profile.evidence.riskKeywordCounts ?? {};
  const warning = profile.risk === 'high'
    ? '- ⚠️ High-risk keywords detected – full compliance scanning enabled\n'
    : '';
  return `## Risk
- Category: **${profile.risk.toUpperCase()}**
- Evidence:
  - High-risk keywords: ${counts.high ?? 0}
  - Medium-risk keywords: ${counts.medium ?? 0}
  - Low-risk keywords: ${counts.low ?? 0}
${warning}`;
}

/** Deployment section of the report. */
function deploymentSection(profile: ProjectProfile): string {
  const { deployment, evidence } = profile;
  const details = deployment === 'cloud'
    ? `- Cloud provider: ${evidence.cloudProvider ?? 'detected'}\n`
    : deployment === 'serverless'
      ? `- Platform: ${evidence.serverlessPlatform ?? 'detected'}\n`
      : deployment === 'edge'
        ? `- Platform: ${evidence.edgePlatform ?? 'detected'}\n`
        : '';
  const cost = deployment === 'cloud' ? 'Required' : 'Not applicable';
  return `## Deployment
- Category: **${deployment.toUpperCase()}**
${details}- Cost Optimization: ${cost}
`;
}

/** Team section of the report. */
function teamSection(profile: ProjectProfile): string {
  const { team, evidence } = profile;
  const process = team === 'solo'
    ? 'Self-merge allowed'
    : team === 'large-org'
      ? '2 reviews required'
      : '1 review required';
  return `## Team
- Category: **${team.toUpperCase()}**
- Evidence:
  - Authors (30d): ${evidence.authorCount30d ?? 'N/A'}
  - Commits (30d): ${evidence.commits30d ?? 'N/A'}
  - PR estimate: ${evidence.prCountEstimate ?? 'N/A'}
  - CODEOWNERS: ${evidence.hasCODEOWNERS ? 'Yes' : 'No'}
- Process: ${process}
`;
}

/** Threshold table of the report. */
function thresholdsSection(profile: ProjectProfile): string {
  const config = adaptQualityConfig(profile);
  const { size, risk, team } = profile;
  return `## Applied Thresholds

| Metric | Standard | Adjusted | Reason |
|--------|----------|----------|--------|
| Max Function Lines | 20 | ${config.maxFunctionLines} | ${size} size |
| Min Coverage | 80% | ${(config.minCoverage * 100).toFixed(0)}% | ${size} size |
| Complexity Limit | 10 | 10 | Default |
| Security Scan | HIGH | ${config.securityScanLevel.toUpperCase()} | ${risk} risk |
| Performance Gates | Required | ${config.requirePerformanceGates ? 'Yes' : 'No'} | ${risk} risk |
| Compliance Matrix | Full | ${config.requireComplianceMatrix ? 'Yes' : 'No'} | ${risk} risk |
| PR Reviews Required | 1 | ${config.requiredPRReviews} | ${team} team |
| SLA Initial Review | <24h | <${config.slaInitialReviewHours}h | ${team} team |
`;
}

/** Static part of the report. */
const REPORT_FOOTER = `## Manual Override

To override auto-detected profile, create \`docs/PROJECT_PROFILE_OVERRIDE.md\`:

\`\`\`yaml
size: large
risk: high
deployment: cloud
team: large-org
\`\`\`

Agent will use override values on next startup.

## Notes

- Profile auto-updates on agent startup (if evidence changes significantly)
- Adjustments applied to quality gates, testing pipeline, compliance scanning
- For questions, see GOAL.md §20.2 and docs/PROJECT_PROFILE.md
`;

/** Generate the markdown report of a profile. */
export function generateMarkdown(profile: ProjectProfile): string {
  return `# Project Profile

**Generated**: ${new Date().toISOString()}
**Source**: Auto-detected at startup

${sizeSection(profile)}${riskSection(profile)}
${deploymentSection(profile)}
${teamSection(profile)}
${thresholdsSection(profile)}${REPORT_FOOTER}`;
}
