import type { MultiSessionManager } from '../manager.js';
import { formatSessionStatus, sessionSummary } from './format.js';

/** The details of the status operation. */
function statusDetails(
  active: ReturnType<MultiSessionManager['getActive']>,
  root: ReturnType<MultiSessionManager['getRoot']>,
  children: ReturnType<MultiSessionManager['getChildren']>,
  diagnostics: ReturnType<MultiSessionManager['getDiagnostics']>
) {
  return {
    operation: 'status',
    diagnostics,
    activeSession: sessionSummary(active),
    rootSession: sessionSummary(root),
    children: children.map((c) => ({ id: c.id, name: c.name })),
  };
}

export function operationStatus(mgr: MultiSessionManager) {
  const active = mgr.getActive();
  const root = mgr.getRoot();
  const children = mgr.getChildren();
  const diagnostics = mgr.getDiagnostics();

  return {
    content: [
      {
        type: 'text',
        text: formatSessionStatus(active, root, children.length, diagnostics),
      },
    ],
    details: statusDetails(active, root, children, diagnostics),
  };
}
