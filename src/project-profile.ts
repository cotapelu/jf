/**
 * Project Profile Auto-Detection
 * Adjusts quality thresholds based on project size, risk, deployment, team
 * GOAL.md §20.2 + docs/PROJECT_PROFILE.md
 *
 * The implementation lives in `src/project-profile/`; this module keeps the
 * public API of the original single file stable.
 */

export type { ProjectProfile, QualityConfig } from './project-profile/types.js';
export { detectProjectProfile } from './project-profile/detect.js';
export { adaptQualityConfig } from './project-profile/quality-config.js';
export { writeProjectProfile } from './project-profile/write.js';
export { loadOverride } from './project-profile/override.js';

import { detectProjectProfile } from './project-profile/detect.js';
import { adaptQualityConfig } from './project-profile/quality-config.js';
import { writeProjectProfile } from './project-profile/write.js';
import { loadOverride } from './project-profile/override.js';

// Export for use in main.ts
export default {
  detectProjectProfile,
  adaptQualityConfig,
  writeProjectProfile,
  loadOverride,
};
