/** Types of the auto-detected project profile and the adapted quality gates. */

export type ProjectProfile = {
  size: 'small' | 'medium' | 'large';
  risk: 'low' | 'medium' | 'high';
  deployment: 'cloud' | 'on-prem' | 'serverless' | 'edge';
  team: 'solo' | 'small' | 'large-org';
  evidence: Record<string, any>;
};

export type QualityConfig = {
  maxFunctionLines: number;
  maxComplexity: number;
  minCoverage: number;
  securityScanLevel: 'low' | 'high' | 'critical';
  requirePerformanceGates: boolean;
  requireComplianceMatrix: boolean;
  requiredPRReviews: number;
  slaInitialReviewHours: number;
};

/** Evidence collected while detecting the profile. */
export type Evidence = Record<string, any>;
