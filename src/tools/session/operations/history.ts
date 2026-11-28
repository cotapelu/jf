import type { MultiSessionManager } from '../manager.js';
import { formatHistoryEntry } from './format.js';

type HistoryEntry = ReturnType<MultiSessionManager['getHistory']>[number];

/** The serialisable form of one history entry. */
function historyDetails(entry: HistoryEntry) {
  return {
    timestamp: entry.timestamp.toISOString(),
    operation: entry.operation,
    sessionId: entry.sessionId,
    details: entry.details,
  };
}

export function operationHistory(mgr: MultiSessionManager, params: { limit?: number }) {
  const limit = params.limit ?? 20;
  const history = mgr.getHistory(limit);
  const lines = history.map(formatHistoryEntry);

  return {
    content: [
      {
        type: 'text',
        text: `📜 Operation History (last ${history.length} entries):\n` + lines.join('\n'),
      },
    ],
    details: {
      operation: 'history',
      count: history.length,
      entries: history.map(historyDetails),
    },
  };
}
