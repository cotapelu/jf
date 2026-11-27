/**
 * Adaptation of the quality thresholds to the detected project profile.
 */

import type { ProjectProfile, QualityConfig } from './types.js';

/** The default thresholds of a medium risk project. */
function baseConfig(): QualityConfig {
  return {
    maxFunctionLines: 20,
    maxComplexity: 10,
    minCoverage: 0.80,
    securityScanLevel: 'high',
    requirePerformanceGates: true,
    requireComplianceMatrix: true,
    requiredPRReviews: 1,
    slaInitialReviewHours: 24,
  };
}

/** Apply the size specific thresholds. */
function applySize(config: QualityConfig, size: ProjectProfile['size']): void {
  if (size === 'small') {
    config.maxFunctionLines = 25;
    config.minCoverage = 0.75;
    config.requirePerformanceGates = false;
    config.requireComplianceMatrix = false;
    return;
  }
  if (size === 'large') {
    config.maxFunctionLines = 15;
    config.minCoverage = 0.85;
    config.securityScanLevel = 'critical';
  }
}

/** Apply the risk specific thresholds. */
function applyRisk(config: QualityConfig, risk: ProjectProfile['risk']): void {
  if (risk === 'high') {
    config.securityScanLevel = 'critical';
    config.requireComplianceMatrix = true;
    config.slaInitialReviewHours = 4;
    return;
  }
  if (risk === 'low') {
    config.securityScanLevel = 'high';
    config.requireComplianceMatrix = false;
  }
}

/** Apply the team specific thresholds. */
function applyTeam(config: QualityConfig, team: ProjectProfile['team']): void {
  if (team === 'solo') {
    config.requiredPRReviews = 0;
    config.slaInitialReviewHours = 168;
    return;
  }
  if (team === 'large-org') {
    config.requiredPRReviews = 2;
    config.slaInitialReviewHours = 4;
  }
}

/** Adapt the quality configuration to the detected profile. */
export function adaptQualityConfig(profile: ProjectProfile): QualityConfig {
  const config = baseConfig();
  applySize(config, profile.size);
  applyRisk(config, profile.risk);
  applyTeam(config, profile.team);
  return config;
}
