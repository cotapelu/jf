import type { MultiSessionManager } from '../manager.js';
import { formatDiagnostics, type SystemMetrics } from './format.js';

/** The system metrics reported by the diagnostics operation. */
function collectSystemMetrics(): SystemMetrics {
  return {
    memory: process.memoryUsage(),
    uptime: process.uptime(),
    nodeVersion: process.version,
    platform: process.platform,
  };
}

export function operationDiagnostics(mgr: MultiSessionManager) {
  const diag = mgr.getDiagnostics();
  const registryState = JSON.stringify(mgr.exportMetadata(), null, 2);
  const system = collectSystemMetrics();

  return {
    content: [
      {
        type: 'text',
        text: formatDiagnostics(diag, system, registryState),
      },
    ],
    details: {
      operation: 'diagnostics',
      ...diag,
      system,
      registryExport: JSON.parse(registryState),
    },
  };
}
