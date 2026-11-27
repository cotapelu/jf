import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import {
  TAG_ENTRY_TYPE,
  markSessionAsRecent,
  mergeTags,
  normalizeTags,
  readSessionTags,
  type SessionMutationResult,
} from "./session-mutations.js";

export interface CreateSessionOptions {
  cwd: string;
  sessionDir: string;
  name?: string;
  tags?: string[];
}

export interface TagSessionOptions {
  filePath: string;
  tags: string[];
  remove?: boolean;
}

/**
 * Create a new session file for the given project. The SDK only persists a
 * session once an entry is appended, so a session-info entry is written to
 * materialise the file.
 */
export async function createSession(options: CreateSessionOptions): Promise<SessionMutationResult> {
  // The SDK only writes a session file once a conversation starts. An empty file
  // is therefore created first and the SDK fills in a valid session header; the
  // file is then renamed to the SDK's <timestamp>_<id>.jsonl convention.
  const draftPath = join(options.sessionDir, `.pending-${randomUUID()}.jsonl`);
  writeFileSync(draftPath, "", { flag: "wx" });
  const opened = SessionManager.open(draftPath, undefined, options.cwd);
  const id = opened.getSessionId();
  const header = readSessionHeader(draftPath);
  const filePath = join(options.sessionDir, `${header.timestamp.replace(/[:.]/g, "-")}_${id}.jsonl`);
  renameSync(draftPath, filePath);
  rmSync(draftPath, { force: true });
  // Point the manager at the final path so later entries are appended there.
  opened.setSessionFile(filePath);
  const name = options.name?.trim();
  const tags = normalizeTags(options.tags ?? []);
  if (name) {
    opened.appendSessionInfo(name);
  }
  if (tags.length > 0) {
    opened.appendCustomEntry(TAG_ENTRY_TYPE, { tags });
  }
  return { id, filePath, tags };
}

/** Read the session header written by the SDK. */
function readSessionHeader(filePath: string): { id: string; timestamp: string } {
  const firstLine = readFileSync(filePath, "utf8").split("\n", 1)[0] ?? "";
  const header = JSON.parse(firstLine) as { id?: string; timestamp?: string };
  return {
    id: header.id ?? "unknown",
    timestamp: header.timestamp ?? new Date().toISOString(),
  };
}

/** Rename a session by appending a session-info entry (the SDK keeps the latest). */
export async function renameSession(filePath: string, name: string): Promise<SessionMutationResult> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Session name must not be empty");
  }
  const manager = SessionManager.open(filePath);
  manager.appendSessionInfo(trimmed);
  return { id: manager.getSessionId(), filePath, tags: readSessionTags(filePath) };
}

/** Add or remove persistent tags on a session. */
export async function tagSession(options: TagSessionOptions): Promise<SessionMutationResult> {
  if (!existsSync(options.filePath)) {
    throw new Error(`Session file not found: ${options.filePath}`);
  }
  const current = readSessionTags(options.filePath);
  const next = mergeTags(current, options.tags, options.remove === true);
  const manager = SessionManager.open(options.filePath);
  manager.appendCustomEntry(TAG_ENTRY_TYPE, { tags: next });
  return { id: manager.getSessionId(), filePath: options.filePath, tags: next };
}

/** Make a session the most recent one of its project. */
export async function switchSession(filePath: string): Promise<SessionMutationResult> {
  if (!existsSync(filePath)) {
    throw new Error(`Session file not found: ${filePath}`);
  }
  const manager = SessionManager.open(filePath);
  markSessionAsRecent(filePath);
  return { id: manager.getSessionId(), filePath, tags: readSessionTags(filePath) };
}
