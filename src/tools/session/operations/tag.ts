import type { MultiSessionManager } from '../manager.js';
import { formatTagResult } from './format.js';

/** The validated parameters of the tag operation. */
interface TagRequest {
  sessionId: string;
  tags: string[];
  action: 'add' | 'remove';
}

/** Validate the parameters of the tag operation. */
function resolveTagRequest(
  mgr: MultiSessionManager,
  params: { sessionId?: string; tags?: string[]; tagAction?: 'add' | 'remove' }
): TagRequest {
  const sessionId = params.sessionId ?? mgr.getActive()?.id;
  if (!sessionId) {
    throw new Error('No active session and no sessionId provided');
  }
  const tags = params.tags ?? [];
  if (tags.length === 0) {
    throw new Error('Tags are required for tag operation');
  }
  if (!params.tagAction) {
    throw new Error('tagAction (add or remove) is required');
  }
  return { sessionId, tags, action: params.tagAction };
}

export function operationTag(
  mgr: MultiSessionManager,
  params: { sessionId?: string; tags?: string[]; tagAction?: 'add' | 'remove' }
) {
  const { sessionId, tags, action } = resolveTagRequest(mgr, params);
  const meta =
    action === 'add' ? mgr.addTags(sessionId, ...tags) : mgr.removeTags(sessionId, ...tags);

  if (!meta) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  return {
    content: [{ type: 'text', text: formatTagResult(action, tags, meta) }],
    details: { operation: 'tag', action, sessionId: meta.id, tags: meta.tags },
  };
}
