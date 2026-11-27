import { existsSync, readFileSync, statSync, utimesSync } from "node:fs";
import { join } from "node:path";

/** Custom session entry type used to persist jf tags. */
export const TAG_ENTRY_TYPE = "jf_tags";

export interface SessionTags {
  tags: string[];
}

export interface SessionMutationResult {
  id: string;
  filePath: string;
  tags: string[];
}

/** Normalise a tag list: trimmed, de-duplicated, order preserved. */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const tag of tags) {
    const value = tag.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    normalized.push(value);
  }
  return normalized;
}

/** Merge tags according to the requested operation. */
export function mergeTags(current: string[], incoming: string[], remove: boolean): string[] {
  const normalizedIncoming = normalizeTags(incoming);
  if (!remove) {
    return normalizeTags([...current, ...normalizedIncoming]);
  }
  const removals = new Set(normalizedIncoming);
  return normalizeTags(current).filter((tag) => !removals.has(tag));
}

/** Read the persisted tag list from a session file (bounded to the header scan window). */
export function readSessionTags(filePath: string, maxLines = 200): string[] {
  if (!existsSync(filePath)) {
    return [];
  }
  const content = readFileSync(filePath, "utf8");
  const tags: string[] = [];
  for (const line of content.split("\n", maxLines)) {
    if (!line.includes(TAG_ENTRY_TYPE)) continue;
    try {
      const entry = JSON.parse(line) as { type?: string; customType?: string; data?: SessionTags };
      if (entry.type !== "custom" || entry.customType !== TAG_ENTRY_TYPE) continue;
      tags.push(...(entry.data?.tags ?? []));
    } catch {
      continue;
    }
  }
  return normalizeTags(tags);
}

/**
 * Make a session the most recent one for its project so that
 * `jf --continue` resumes it. The SDK selects the session with the newest mtime.
 */
export function markSessionAsRecent(filePath: string): void {
  const now = new Date();
  utimesSync(filePath, now, now);
}

/** Age of a session file in milliseconds (used for deterministic ordering in tests). */
export function sessionMtime(filePath: string): number {
  return statSync(filePath).mtimeMs;
}

/** Absolute path of a session file inside a project session directory. */
export function sessionPathIn(projectRoot: string, fileName: string): string {
  return join(projectRoot, fileName);
}
