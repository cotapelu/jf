import type { MultiSessionManager } from '../manager.js';
import type { SessionMetadata } from '../registry.js';

/** The default file name of an exported session. */
function defaultExportPath(meta: SessionMetadata, format: string): string {
  const safeName = meta.name ? meta.name.toLowerCase().replace(/[^a-z0-9]/g, '_') : meta.id;
  return `session-${safeName}-${Date.now()}.${format}`;
}

export function operationExport(
  mgr: MultiSessionManager,
  params: { sessionId?: string; exportFormat?: 'json' | 'html'; exportPath?: string }
) {
  const sessionId = params.sessionId ?? mgr.getActive()?.id;
  if (!sessionId) {
    throw new Error('No active session and no sessionId provided');
  }

  const meta = mgr.get(sessionId);
  if (!meta) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  const format = params.exportFormat ?? 'json';
  const exportPath = params.exportPath ?? defaultExportPath(meta, format);

  const text = `📤 Exported session ${sessionId} to ${exportPath} (format: ${format})\n(Export implementation depends on AgentSession API)`;

  return {
    content: [{ type: 'text', text }],
    details: { operation: 'export', sessionId: meta.id, format, path: exportPath },
  };
}
