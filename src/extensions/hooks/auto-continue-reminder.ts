#!/usr/bin/env node
/**
 * Reminder loading for the auto-continue hook.
 *
 * The reminder lives in `AUTO-CONTINUE.md` at the project root. It is loaded
 * lazily and cached so importing the extension has no side effects and the
 * file is read at most once per process.
 */

import * as path from "node:path";
import { existsSync, readFileSync } from "node:fs";

export const DEFAULT_IDLE_MESSAGE =
  "Continue next task in docs/TODO.md, remember update done and git commit.";
export const REMINDER_FILE = "AUTO-CONTINUE.md";

const PROJECT_MARKERS = ["package.json", ".git", "pi.config.json"];

/** Walk up from `startPath` until a project marker is found. */
export function findProjectRoot(startPath: string): string {
  let current = startPath;
  const root = path.parse(current).root;
  while (current && current !== root) {
    if (PROJECT_MARKERS.some((marker) => existsSync(path.join(current, marker)))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return startPath;
}

/** Read the reminder file, falling back to the default message. */
export function loadReminderMessage(projectRoot: string): string | null {
  const filePath = path.join(projectRoot, REMINDER_FILE);
  if (!existsSync(filePath)) return null;
  const content = readFileSync(filePath, "utf-8");
  const trimmed = content.trim();
  return trimmed.length > 0 ? trimmed : null;
}

let cachedIdleMessage: string | undefined;

/** The reminder is loaded lazily so importing the extension has no side effects. */
export function getIdleMessage(cwd: string = process.cwd()): string {
  if (cachedIdleMessage !== undefined) return cachedIdleMessage;
  cachedIdleMessage = resolveIdleMessage(cwd);
  return cachedIdleMessage;
}

/** Resolve the reminder for the current project, never throwing. */
export function resolveIdleMessage(cwd: string = process.cwd()): string {
  try {
    const reminder = loadReminderMessage(findProjectRoot(cwd));
    return reminder ?? DEFAULT_IDLE_MESSAGE;
  } catch {
    return DEFAULT_IDLE_MESSAGE;
  }
}

/** Reset the cached reminder (used by the tests). */
export function resetIdleMessageCache(): void {
  cachedIdleMessage = undefined;
}
