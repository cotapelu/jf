import type { MultiSessionManager } from '../manager.js';
import { formatSessionInfo, sessionDetails } from './format.js';

export function operationInfo(mgr: MultiSessionManager, params: { sessionId?: string }) {
  const sessionId = params.sessionId ?? mgr.getActive()?.id;
  if (!sessionId) {
    throw new Error('No active session and no sessionId provided');
  }

  const meta = mgr.get(sessionId);
  if (!meta) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  const childCount = mgr.getRegistry().getChildren(meta.id).length;

  return {
    content: [{ type: 'text', text: formatSessionInfo(meta, childCount) }],
    details: {
      operation: 'info',
      session: sessionDetails(meta, childCount),
    },
  };
}
