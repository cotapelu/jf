import { closeSync, openSync, readdirSync, readSync, rmSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";

export interface SessionSummary {
  id: string;
  name?: string;
  tags: string[];
  timestamp: string;
  cwd: string;
  filePath: string;
}

interface SessionHeader {
  type: string;
  id?: string;
  timestamp?: string;
  cwd?: string;
}

interface SessionInfoEntry {
  type: string;
  name?: string;
}

interface SessionTagEntry {
  type: string;
  customType?: string;
  data?: { tags?: string[] };
}

/** Bytes read from the beginning of a transcript (header and early metadata). */
const HEAD_BYTES = 32 * 1024;
/** Bytes read from the end of a transcript (latest name and tags). */
const TAIL_BYTES = 32 * 1024;
/** Bytes read when only the session header is required. */
const HEADER_BYTES = 4 * 1024;

function collectSessionFiles(root: string, current: string, files: string[]): string[] {
  let entries;
  try {
    entries = readdirSync(current, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const absolutePath = join(current, entry.name);
    if (entry.isDirectory()) {
      collectSessionFiles(root, absolutePath, files);
    } else if (entry.isFile() && entry.name.endsWith(".jsonl")) {
      files.push(absolutePath);
    }
  }
  return files;
}

/** Read the first `maxBytes` bytes of a file as text. */
function readHeadText(filePath: string, maxBytes: number): string {
  let fd: number | undefined;
  try {
    fd = openSync(filePath, "r");
    const buffer = Buffer.alloc(maxBytes);
    const bytesRead = readSync(fd, buffer, 0, maxBytes, 0);
    return buffer.subarray(0, bytesRead).toString("utf8");
  } catch {
    return "";
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/**
 * Read the last `maxBytes` bytes of a file as text.
 * Transcripts grow without bound, so the newest metadata (display name and
 * tags) is looked up at the end of the file instead of scanning it entirely.
 */
function readTailText(filePath: string, maxBytes: number): string {
  let fd: number | undefined;
  try {
    const size = statSync(filePath).size;
    if (size <= maxBytes) {
      return readHeadText(filePath, maxBytes);
    }
    fd = openSync(filePath, "r");
    const buffer = Buffer.alloc(maxBytes);
    const bytesRead = readSync(fd, buffer, 0, maxBytes, size - maxBytes);
    return buffer.subarray(0, bytesRead).toString("utf8");
  } catch {
    return "";
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

function parseHeader(line: string | undefined): SessionHeader | undefined {
  if (!line) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(line) as SessionHeader;
    return parsed.type === "session" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** The header is always the first line of a transcript. */
function readHeader(filePath: string): SessionHeader | undefined {
  return parseHeader(readHeadText(filePath, HEADER_BYTES).split("\n")[0]);
}

/** The latest display name inside a chunk of the transcript. */
function findNameIn(text: string): string | undefined {
  let name: string | undefined;
  for (const line of text.split("\n")) {
    try {
      const entry = JSON.parse(line) as SessionInfoEntry;
      if (entry.type === "session_info" && entry.name) {
        name = entry.name;
      }
    } catch {
      continue;
    }
  }
  return name;
}

/** The tags inside a chunk of the transcript. */
function findTagsIn(text: string): string[] {
  const tags: string[] = [];
  for (const line of text.split("\n")) {
    if (!line.includes("jf_tags")) {
      continue;
    }
    try {
      const entry = JSON.parse(line) as SessionTagEntry;
      if (entry.type !== "custom" || entry.customType !== "jf_tags") {
        continue;
      }
      tags.push(...(entry.data?.tags ?? []));
    } catch {
      continue;
    }
  }
  return tags;
}

function readSessionSummary(filePath: string): SessionSummary | undefined {
  const header = readHeader(filePath);
  if (!header?.id) {
    return undefined;
  }
  const head = readHeadText(filePath, HEAD_BYTES);
  const tail = readTailText(filePath, TAIL_BYTES);
  const name = findNameIn(tail) ?? findNameIn(head);
  const tags = [...new Set([...findTagsIn(head), ...findTagsIn(tail)])];
  return {
    id: header.id,
    name,
    tags,
    timestamp: header.timestamp ?? "",
    cwd: header.cwd ?? "",
    filePath,
  };
}

export function listSessions(roots: string[]): SessionSummary[] {
  const summaries = roots
    .flatMap((root) => collectSessionFiles(root, root, []))
    .map(readSessionSummary)
    .filter((summary): summary is SessionSummary => summary !== undefined);
  return summaries.sort((left, right) => right.timestamp.localeCompare(left.timestamp));
}

/** Pick the session matching the id exactly, or the only one sharing a prefix. */
function pickSession(sessions: SessionSummary[], id: string): SessionSummary | undefined {
  const exact = sessions.find((session) => session.id === id);
  if (exact) {
    return exact;
  }
  const prefixed = sessions.filter((session) => session.id.startsWith(id));
  return prefixed.length === 1 ? prefixed[0] : undefined;
}

/**
 * Narrow the candidate transcripts before reading them.
 * Session files are named `<timestamp>_<id>.jsonl`, so the file name already
 * carries the id and only the matching files need to be parsed.
 */
function candidatesForId(files: string[], id: string): string[] {
  const named = files.filter((file) => basename(file).includes(id));
  return named.length > 0 ? named : files;
}

/** Read only the headers of every transcript (cheap fallback lookup). */
function headerSummaries(files: string[]): SessionSummary[] {
  const summaries: SessionSummary[] = [];
  for (const filePath of files) {
    const header = readHeader(filePath);
    if (!header?.id) {
      continue;
    }
    summaries.push({
      id: header.id,
      tags: [],
      timestamp: header.timestamp ?? "",
      cwd: header.cwd ?? "",
      filePath,
    });
  }
  return summaries;
}

export function findSession(roots: string[], id: string): SessionSummary | undefined {
  const files = roots.flatMap((root) => collectSessionFiles(root, root, []));
  const named = candidatesForId(files, id);
  if (named.length < files.length) {
    const sessions = named
      .map(readSessionSummary)
      .filter((summary): summary is SessionSummary => summary !== undefined);
    const matched = pickSession(sessions, id);
    if (matched) {
      return matched;
    }
  }
  const matched = pickSession(headerSummaries(files), id);
  if (!matched) {
    return undefined;
  }
  const summary = readSessionSummary(matched.filePath);
  return summary ?? matched;
}

export function deleteSession(roots: string[], id: string): boolean {
  const session = findSession(roots, id);
  if (!session) {
    return false;
  }
  rmSync(session.filePath, { force: true });
  return true;
}

/** Mirrors the SDK layout: sessions are grouped per encoded working directory. */
export function projectSessionRoot(agentDir: string, cwd: string): string {
  const resolvedCwd = resolve(cwd);
  const safePath = `--${resolvedCwd.replace(/^[/\\]/, "").replace(/[/\\:]/g, "-")}--`;
  return join(agentDir, "sessions", safePath);
}
