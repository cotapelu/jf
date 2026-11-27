import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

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

/** Only the first lines are scanned for the display name to bound I/O on large transcripts. */
const MAX_NAME_SCAN_LINES = 200;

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

function readLines(filePath: string, limit: number): string[] {
  try {
    return readFileSync(filePath, "utf8").split("\n", limit);
  } catch {
    return [];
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

function findTags(lines: string[]): string[] {
  const tags: string[] = [];
  for (const line of lines) {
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
  return [...new Set(tags)];
}

function findName(lines: string[]): string | undefined {
  let name: string | undefined;
  for (const line of lines.slice(1)) {
    try {
      const entry = JSON.parse(line) as SessionInfoEntry;
      if (entry.type === "session_info" && entry.name) {
        // The SDK keeps the latest session_info entry as the display name.
        name = entry.name;
      }
    } catch {
      continue;
    }
  }
  return name;
}

function readSessionSummary(filePath: string): SessionSummary | undefined {
  const lines = readLines(filePath, MAX_NAME_SCAN_LINES);
  const header = parseHeader(lines[0]);
  if (!header?.id) {
    return undefined;
  }
  return {
    id: header.id,
    name: findName(lines),
    tags: findTags(lines),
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

export function findSession(roots: string[], id: string): SessionSummary | undefined {
  const sessions = listSessions(roots);
  const exact = sessions.find((session) => session.id === id);
  if (exact) {
    return exact;
  }
  const prefixed = sessions.filter((session) => session.id.startsWith(id));
  return prefixed.length === 1 ? prefixed[0] : undefined;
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
