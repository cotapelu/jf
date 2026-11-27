// ============================================================================
// 1. IMPORTS
// ============================================================================

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { createLogger } from '../utils/logger.js';
import { getAllBuiltinPrompts } from './prompts/index.js';
import { createGoalCommand } from './goal-command.js';
import { createPromptCommand } from './prompt-command.js';

const logger = createLogger('PromptHook');

// ============================================================================
// 2. PUBLIC API
// ============================================================================

/**
 * Main extension factory
 */
export default function(pi: ExtensionAPI) {
  logger.info('Extension loaded');

  const prompts = getAllBuiltinPrompts();

  // Command: /goal - reads GOAL.md from project root
  pi.registerCommand('goal', createGoalCommand(pi));

  // Command: /prompt - execute built-in prompts with argument substitution
  pi.registerCommand(
    'prompt',
    createPromptCommand({
      pi,
      prompts,
      parseArgs: parseCommandArgs,
      substituteArgs: substitutePromptArgs,
    }),
  );
}

// ============================================================================
// 3. PRIVATE IMPLEMENTATION
// ============================================================================

/**
 * Parses a command line string into arguments, respecting quoted strings.
 * @param input - Raw input string
 * @returns Array of argument strings
 */
export function parseCommandArgs(input: string): string[] {
  const result: string[] = [];
  const regex = /[^\s"']+|"([^"]*)"|'([^']*)'/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    if (match[1] !== undefined) {
      result.push(match[1]);
    } else if (match[2] !== undefined) {
      result.push(match[2]);
    } else {
      result.push(match[0]);
    }
  }
  return result;
}

/**
 * Substitutes placeholders in content with provided arguments.
 *
 * Placeholders:
 * - $1, $2, ...: positional args (1-indexed), missing -> empty string
 * - $@ or $ARGUMENTS: all args joined by space
 * - ${N:-default}: arg N if present and non-empty, else default
 * - ${@:N}: slice from N (1-indexed) to end
 * - ${@:N:L}: slice from N with length L
 *
 * @param content - Template content
 * @param args - Argument values
 * @returns Substituted string
 */
export function substitutePromptArgs(content: string, args: string[]): string {
  let result = content;
  result = result.replace(/\$([0-9]+)/g, (_, n) => { const index = parseInt(n, 10) - 1; return index >= 0 && index < args.length ? args[index] : ''; });
  result = result.replace(/\$(?:@|ARGUMENTS)/g, () => args.join(' '));
  result = result.replace(/\$\{([0-9]+):-(.*?)\}/g, (_, n, def) => { const index = parseInt(n, 10) - 1; const arg = args[index]; return (arg !== undefined && arg !== '') ? arg : def; });
  result = result.replace(/\$\{@:([0-9]+)(?::([0-9]+))?\}/g, (_, startStr, lenStr) => { const start = parseInt(startStr, 10) - 1; if (start < 0) return ''; const length = lenStr ? parseInt(lenStr, 10) : undefined; const slice = length !== undefined ? args.slice(start, start + length) : args.slice(start); return slice.join(' '); });
  return result;
}
