#!/usr/bin/env node

/**
 * Bash Action - Minimal, powerful.
 * Two actions: shell (arbitrary bash) + glob (find files).
 */

import type {
  ExtensionAPI,
  ToolDefinition,
  Theme,
  AgentToolResult,
  AgentToolUpdateCallback,
  ExtensionContext,
} from '@earendil-works/pi-coding-agent';
import { createBashToolDefinition } from '@earendil-works/pi-coding-agent';
import { Text } from '@earendil-works/pi-tui';
import { Type } from 'typebox';
import crypto from 'crypto';

// ============================================================================
// 1. TYPES
// ============================================================================

export interface BashAction {
  name: string;
  description: string;
  schema: any;
  buildCommand: (args: any) => string;
  render?: (result: BashResult, theme: Theme, options?: any) => any;
  options?: {
    cache?: { ttl: number };
    rateLimit?: { max: number; windowMs: number };
    timeout?: number;
  };
}

export interface BashResult {
  stdout: string;
  stderr: string;
  code: number;
  duration: number;
  cached?: boolean;
}

interface Metrics {
  count: number;
  totalDuration: number;
  avgDuration: number;
  errors: number;
  lastError?: string;
  lastRun?: number;
}

interface CacheEntry {
  result: BashResult;
  expires: number;
}

// ============================================================================
// 2. DATA STRUCTURES
// ============================================================================

class SimpleLRUCache {
  private cache = new Map<string, CacheEntry>();
  private maxSize: number;
  private defaultTTL: number;
  constructor(maxSize: number = 1000, defaultTTL: number = 60000) {
    this.maxSize = maxSize;
    this.defaultTTL = defaultTTL;
  }
  get(key: string): BashResult | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expires) {
      this.cache.delete(key);
      return null;
    }
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.result;
  }
  set(key: string, result: BashResult, ttl?: number): void {
    if (ttl === 0) return;
    const expires = Date.now() + (ttl ?? this.defaultTTL);
    const entry: CacheEntry = { result, expires };
    if (this.cache.has(key)) this.cache.delete(key);
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    this.cache.set(key, entry);
  }
  size(): number {
    return this.cache.size;
  }
  clear(): void {
    this.cache.clear();
  }
}

class TokenBucket {
  private tokens: number;
  private lastRefill: number;
  private readonly capacity: number;
  private readonly refillRate: number;
  private readonly intervalMs: number;
  constructor(capacity: number, tokensPerInterval: number, intervalMs: number) {
    this.capacity = capacity;
    this.tokens = capacity;
    this.lastRefill = Date.now();
    this.refillRate = tokensPerInterval / intervalMs;
    this.intervalMs = intervalMs;
  }
  private refill(): void {
    const now = Date.now();
    const timePassed = now - this.lastRefill;
    if (timePassed > 0) {
      const tokensToAdd = timePassed * this.refillRate;
      this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
      this.lastRefill = now;
    }
  }
  tryRemoveTokens(amount: number = 1): boolean {
    this.refill();
    if (this.tokens >= amount) {
      this.tokens -= amount;
      return true;
    }
    return false;
  }
}

// ============================================================================
// 3. BASH ACTION EXECUTOR (Class)
// ============================================================================

/** The error message of a value whose primitive type does not match. */
function checkPrimitiveType(value: any, type: string | undefined): string | null {
  if (type === 'string') return typeof value !== 'string' ? 'Must be string' : null;
  if (type === 'number') return typeof value !== 'number' ? 'Must be number' : null;
  if (type === 'boolean') return typeof value !== 'boolean' ? 'Must be boolean' : null;
  if (type === 'integer') return !Number.isInteger(value) ? 'Must be integer' : null;
  return null;
}

/** The error message of a value that violates a schema constraint. */
function checkConstraints(value: any, typeDef: any): string | null {
  if (typeDef.enum && !typeDef.enum.includes(value)) {
    return `Must be one of: ${typeDef.enum.join(', ')}`;
  }
  if (typeDef.minimum !== undefined && value < typeDef.minimum) {
    return `>= ${typeDef.minimum}`;
  }
  if (typeDef.maximum !== undefined && value > typeDef.maximum) {
    return `<= ${typeDef.maximum}`;
  }
  return null;
}

/** The error message of a value that does not match its schema type. */
function checkValueType(value: any, typeDef: any): string | null {
  return checkPrimitiveType(value, typeDef.type) ?? checkConstraints(value, typeDef);
}

export class BashActionExecutor {
  private actions = new Map<string, BashAction>();
  private bashTool: any;
  private cache: SimpleLRUCache;
  private metrics = new Map<string, Metrics>();
  private rateLimiters = new Map<string, TokenBucket>();
  private ctx: ExtensionContext;
  private cacheHits = 0;
  private cacheMisses = 0;

  constructor(
    ctx: ExtensionContext,
    options: { cacheSize?: number; cacheDefaultTTL?: number } = {}
  ) {
    this.ctx = ctx;
    this.cache = new SimpleLRUCache(options.cacheSize || 1000, options.cacheDefaultTTL || 60000);
    const cwd = ctx.cwd || process.cwd();
    this.bashTool = createBashToolDefinition(cwd, { commandPrefix: '' });
  }

  registerAction(action: BashAction): void {
    if (this.actions.has(action.name)) {
      throw new Error(`Action "${action.name}" already registered`);
    }
    this.actions.set(action.name, action);
    this.metrics.set(action.name, { count: 0, totalDuration: 0, avgDuration: 0, errors: 0 });
    if (action.options?.rateLimit) {
      this.rateLimiters.set(
        action.name,
        new TokenBucket(
          action.options.rateLimit.max,
          action.options.rateLimit.max,
          action.options.rateLimit.windowMs
        )
      );
    }
  }

  /** The action of a name, with a readable error when it is unknown. */
  private requireAction(actionName: string): BashAction {
    const action = this.actions.get(actionName);
    if (!action) {
      const available = Array.from(this.actions.keys()).join(', ');
      throw new Error(`Unknown action: ${actionName}. Available: ${available}`);
    }
    return action;
  }

  /** Run the action and return its raw result. */
  private async runAction(
    action: BashAction,
    actionName: string,
    args: any,
    signal?: AbortSignal,
    onUpdate?: AgentToolUpdateCallback<any>
  ): Promise<any> {
    this.enforceRateLimit(actionName);
    this.validateArgsOrThrow(args, action.schema);
    const command = this.buildCommand(action, args);
    const timeoutMs = action.options?.timeout || 30000;
    return await this.executeCommand(actionName, command, signal, onUpdate, timeoutMs);
  }

  private async executeOrchestration(
    actionName: string,
    args: any,
    signal?: AbortSignal,
    onUpdate?: AgentToolUpdateCallback<any>
  ): Promise<BashResult> {
    const action = this.requireAction(actionName);
    const startTime = Date.now();
    const cacheKey = this.makeCacheKey(actionName, args);

    try {
      const cached = await this.checkCache(cacheKey, startTime, actionName);
      if (cached) return cached;

      const result = await this.runAction(action, actionName, args, signal, onUpdate);
      return this.handleResult(action, cacheKey, startTime, result);
    } catch (error: any) {
      this.updateMetrics(actionName, Date.now() - startTime, true, error.message);
      throw error;
    }
  }

  async execute(
    actionName: string,
    args: any,
    signal?: AbortSignal,
    onUpdate?: AgentToolUpdateCallback<any>
  ): Promise<BashResult> {
    return await this.executeOrchestration(actionName, args, signal, onUpdate);
  }

  private makeCacheKey(actionName: string, args: any): string {
    return `${actionName}:${crypto.createHash('md5').update(JSON.stringify(args)).digest('hex')}`;
  }

  private async checkCache(cacheKey: string, startTime: number, actionName: string): Promise<BashResult | null> {
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.cacheHits++;
      this.updateMetrics(actionName, Date.now() - startTime, false);
      return { ...cached, cached: true };
    }
    this.cacheMisses++;
    return null;
  }

  private enforceRateLimit(actionName: string): void {
    const action = this.actions.get(actionName);
    if (action?.options?.rateLimit) {
      const limiter = this.rateLimiters.get(actionName);
      if (limiter && !limiter.tryRemoveTokens(1)) {
        throw new Error(`Rate limit exceeded for action "${actionName}"`);
      }
    }
  }

  private validateArgsOrThrow(args: any, schema: any): void {
    const validationResult = this.validateArgs(args, schema);
    if (!validationResult.valid) {
      const errors = (validationResult.errors || [])
        .map((e: any) => `${e.path || ''}: ${e.message}`)
        .join('; ');
      throw new Error(`Validation failed: ${errors}`);
    }
  }

  private buildCommand(action: BashAction, args: any): string {
    const command = action.buildCommand(args);
    if (!command || typeof command !== 'string') {
      throw new Error(`Action "${action.name}" returned invalid command`);
    }
    return command;
  }

  /** The call id of one command execution. */
  private buildToolCallId(actionName: string): string {
    return `bash-${actionName}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  /** The timer that aborts a command that runs too long. */
  private startAbortTimer(signal?: AbortSignal, timeoutMs?: number): NodeJS.Timeout | null {
    if (!signal) return null;
    return setTimeout(() => signal.dispatchEvent(new Event('abort')), timeoutMs || 30000);
  }

  private async executeCommand(
    actionName: string,
    command: string,
    signal?: AbortSignal,
    onUpdate?: AgentToolUpdateCallback<any>,
    timeoutMs?: number
  ): Promise<any> {
    const timeoutId = this.startAbortTimer(signal, timeoutMs);
    try {
      return await this.bashTool.execute(
        this.buildToolCallId(actionName),
        { command },
        signal,
        onUpdate,
        this.ctx
      );
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  /** The bash result of a raw command result. */
  private buildBashResult(result: any, startTime: number): BashResult {
    return {
      stdout: result.content.map((c: any) => c.text).join('\n'),
      stderr: result.details?.stderr || '',
      code: result.details?.code || 0,
      duration: Date.now() - startTime,
    };
  }

  /** Store the result in the cache when the action allows it. */
  private cacheResult(action: BashAction, cacheKey: string, bashResult: BashResult): void {
    if (!action.options?.cache || bashResult.code !== 0) return;
    this.cache.set(cacheKey, bashResult, action.options.cache.ttl);
  }

  private handleResult(
    action: BashAction,
    cacheKey: string,
    startTime: number,
    result: any
  ): BashResult {
    if (result.isError) {
      throw new Error(
        result.content[0]?.text || `Command failed with exit code ${result.details?.code || 1}`
      );
    }

    const bashResult = this.buildBashResult(result, startTime);
    this.cacheResult(action, cacheKey, bashResult);
    this.updateMetrics(action.name, bashResult.duration, false);
    return bashResult;
  }

  private validateArgs(
    args: any,
    schema: any
  ): { valid: boolean; errors?: Array<{ path?: string; message: string }> } {
    if (!schema) return { valid: true };
    try {
      const errors = this.collectValidationErrors(args, schema);
      return { valid: errors.length === 0, errors };
    } catch (e) {
      return { valid: false, errors: [{ message: String(e) }] };
    }
  }

  private collectValidationErrors(
    args: any,
    schema: any
  ): Array<{ path?: string; message: string }> {
    const errors: Array<{ path?: string; message: string }> = [];
    errors.push(...this.checkRequiredFields(args, schema.required || []));
    errors.push(...this.checkFieldTypes(args, schema.properties || {}));
    return errors;
  }

  private checkRequiredFields(
    args: any,
    required: string[]
  ): Array<{ path: string; message: string }> {
    const errors: Array<{ path: string; message: string }> = [];
    for (const field of required) {
      if (args[field] === undefined) errors.push({ path: field, message: 'Required' });
    }
    return errors;
  }

  private checkFieldTypes(
    args: any,
    props: Record<string, any>
  ): Array<{ path?: string; message: string }> {
    const errors: Array<{ path?: string; message: string }> = [];
    for (const [key, typeDef] of Object.entries(props)) {
      if (args[key] === undefined) continue;
      const message = checkValueType(args[key], typeDef);
      if (message) errors.push({ path: key, message });
    }
    return errors;
  }

  private updateMetrics(
    actionName: string,
    duration: number,
    isError: boolean,
    errorMsg?: string
  ): void {
    const m = this.metrics.get(actionName);
    if (!m) return;
    m.count++;
    m.totalDuration += duration;
    m.avgDuration = m.count > 0 ? m.totalDuration / m.count : 0;
    if (isError) {
      m.errors++;
      m.lastError = errorMsg;
    }
    m.lastRun = Date.now();
  }

  getMetrics(actionName?: string): any {
    if (actionName) {
      const m = this.metrics.get(actionName);
      return m ? { ...m } : null;
    }
    const all: any = {};
    for (const [name, m] of this.metrics) {
      all[name] = { ...m };
    }
    return all;
  }

  getStats(): any {
    return {
      totalActions: this.actions.size,
      cacheSize: this.cache.size(),
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      cacheHitRate:
        this.cacheHits + this.cacheMisses > 0
          ? (this.cacheHits / (this.cacheHits + this.cacheMisses)) * 100
          : 0,
      actions: Array.from(this.actions.keys()),
      metrics: this.getMetrics(),
    };
  }

  listActions(): BashAction[] {
    return Array.from(this.actions.values());
  }

  getAction(name: string): BashAction | undefined {
    return this.actions.get(name);
  }

  removeAction(name: string): BashAction | undefined {
    this.metrics.delete(name);
    this.rateLimiters.delete(name);
    return this.actions.delete(name) ? this.actions.get(name) : undefined;
  }

  /** The argument lines of the help of one action. */
  private buildActionArguments(action: BashAction): string[] {
    if (!action.schema?.properties) return [];
    const props = action.schema.properties as Record<string, any>;
    const required = action.schema.required || [];
    const lines = ['\nArguments:'];
    for (const [key, prop] of Object.entries(props)) {
      const req = required.includes(key) ? '*' : '';
      lines.push(`  ${key}${req} (${prop.type || 'any'}): ${prop.description || ''}`);
    }
    return lines;
  }

  /** The metrics line of the help of one action. */
  private buildActionMetrics(actionName: string): string[] {
    const m = this.metrics.get(actionName);
    if (!m) return [];
    return [
      `\nMetrics: runs=${m.count}, avg=${Math.round(m.avgDuration)}ms, errors=${m.errors}`
    ];
  }

  /** The option lines of the help of one action. */
  private buildActionOptions(action: BashAction): string[] {
    if (!action.options) return [];
    const lines = ['\nOptions:'];
    if (action.options.cache) lines.push(`  Cache: TTL=${action.options.cache.ttl}ms`);
    if (action.options.rateLimit) {
      lines.push(
        `  Rate limit: ${action.options.rateLimit.max}/${action.options.rateLimit.windowMs}ms`
      );
    }
    if (action.options.timeout) lines.push(`  Timeout: ${action.options.timeout}ms`);
    return lines;
  }

  private buildSingleActionHelp(actionName: string, action: BashAction): string {
    const lines: string[] = [`=== ${actionName} ===`, `\nDescription: ${action.description}`];
    lines.push(...this.buildActionArguments(action));
    lines.push(...this.buildActionMetrics(actionName));
    lines.push(...this.buildActionOptions(action));
    return lines.join('\n');
  }

  private buildGeneralHelp(): string {
    let output = `Bash Action (${this.actions.size} actions):\n\n`;
    for (const action of this.actions.values()) {
      const m = this.metrics.get(action.name);
      output += `• ${action.name.padEnd(15)} ${action.description}`;
      if (m) output += ` [${m.count} runs]`;
      output += '\n';
    }
    output += '\nUse bash_action({ action: "<name>", args: {...} })';
    return output;
  }

  getHelp(actionName?: string): string {
    if (actionName) {
      const action = this.actions.get(actionName);
      if (!action) return `Action "${actionName}" not found`;
      return this.buildSingleActionHelp(actionName, action);
    }
    return this.buildGeneralHelp();
  }
}

// ============================================================================
// 4. TOOL DEFINITION
// ============================================================================

// Prompts and parameters as constants
const BASH_TOOL_PROMPT_GUIDELINES: string[] = [
  '=== BASH ACTION ===',
  'Bash command executor. Two built-in actions:',
  '',
  "🔹 action: 'shell'",
  '   Execute arbitrary bash command.',
  '   Args: { command: string, timeout?: number (ms, default 30000) }',
  '   ⚠️  WARNING: Rate limited 5/min, NO cache, can run ANY command!',
  "   Example: bash_action({ action: 'shell', args: { command: 'ls -la' } })",
  '',
  "🔹 action: 'glob'",
  '   Find files by glob pattern.',
  "   Args: { pattern: string (e.g., '**/*.ts'), path?: string (default: cwd) }",
  '   ✓ Safe, cached 10s, timeout 15s.',
  "   Example: bash_action({ action: 'glob', args: { pattern: 'src/**/*.ts' } })",
  '',
  "🔹 action: 'list'",
  '   List all available actions (no args).',
  '',
  "🔹 action: 'stats'",
  '   Show framework metrics (cache hit rate, per-action stats).',
  '',
  '=== DISCOVERY ===',
  "To see all actions: bash_action({ action: 'list', args: {} })",
  "To see help for one action: bash_action({ action: 'shell', args: {} })",
  "To see stats: bash_action({ action: 'stats', args: {} })",
  '',
  '=== OUTPUT FORMAT ===',
  "Success: { content: [{type:'text', text: stdout}], details: {action, duration, code, cached?}, isError: false }",
  "Error:   { content: [{type:'text', text: '❌ ...'}], details: {action, error}, isError: true }",
  '',
  '=== EXTENDING ===',
  'To add custom actions, use BashActionExecutor.registerAction({ name, description, schema, buildCommand, options? }).',
  '',
  '=== WARNINGS ===',
  '⚠️  Never run shell commands from untrusted sources.',
  '⚠️  shell action: rate limited, no cache - design for this!',
  '✓ glob action: safe, cache aggressively for performance.',
  '',
  '=== QUICK EXAMPLES ===',
  "Echo:     bash_action({ action: 'shell', args: { command: 'echo Hello' } })",
  "Find .ts: bash_action({ action: 'glob', args: { pattern: '**/*.ts' } })",
  "List all: bash_action({ action: 'list', args: {} })",
  "Metrics:  bash_action({ action: 'stats', args: {} })",
  '',
  'Use extreme caution with shell action.',
];

const BASH_TOOL_PARAMETERS: any = {
  type: 'object',
  properties: {
    action: { type: 'string', description: "Action name: 'shell', 'glob', 'list', 'stats'." },
    args: { type: 'object', description: 'Action arguments.' },
  },
  required: ['action', 'args'],
};

// ============================================================================
// Extracted helpers (for length compliance)
// ============================================================================

function ensureExecutor(ctx: ExtensionContext): BashActionExecutor {
  if (!actionExecutor) {
    actionExecutor = new BashActionExecutor(ctx, { cacheSize: 1000, cacheDefaultTTL: 60000 });
    registerBuiltinActions(actionExecutor);
  }
  return actionExecutor;
}

/** The result of the `list` meta command. */
function listActionsResult(executor: BashActionExecutor): AgentToolResult<any> {
  return {
    content: [{ type: 'text', text: executor.getHelp() }],
    details: { actions: executor.listActions() },
    isError: false,
  };
}

/** The result of the `stats` meta command. */
function statsResult(executor: BashActionExecutor): AgentToolResult<any> {
  const stats = executor.getStats();
  const text = [
    `Bash Action Stats`,
    `Actions: ${stats.totalActions}`,
    `Cache: ${stats.cacheSize} (hits ${stats.cacheHits}, miss ${stats.cacheMisses}, rate ${stats.cacheHitRate.toFixed(1)}%)`,
  ].join('\n');
  return { content: [{ type: 'text', text }], details: stats, isError: false };
}

/** The result of the help meta command. */
function helpResult(executor: BashActionExecutor, action: string): AgentToolResult<any> {
  return {
    content: [{ type: 'text', text: executor.getHelp(action) }],
    details: { action },
    isError: false,
  };
}

function handleBashMetaCommands(
  executor: BashActionExecutor,
  action: string,
  args: any
): AgentToolResult<any> | null {
  if (action === 'list') return listActionsResult(executor);
  if (action === 'stats') return statsResult(executor);
  if (Object.keys(args).length === 0 && executor.getAction(action)) {
    return helpResult(executor, action);
  }
  return null;
}

/** The result of a finished bash action. */
function bashActionResult(action: string, result: any): AgentToolResult<any> {
  return {
    content: [{ type: 'text', text: result.stdout }],
    details: {
      action,
      duration: result.duration,
      code: result.code,
      cached: result.cached,
      stderr: result.stderr,
    },
    isError: result.code !== 0,
  };
}

/** The result of a failed bash action. */
function bashActionError(action: string, error: any): AgentToolResult<any> {
  return {
    content: [{ type: 'text', text: `❌ ${error.message}` }],
    details: { action, error: error.message },
    isError: true,
  };
}

async function executeBashAction(
  toolCallId: string,
  params: { action: string; args: Record<string, any> },
  signal: AbortSignal | undefined,
  onUpdate: AgentToolUpdateCallback<any> | undefined,
  ctx: ExtensionContext
): Promise<AgentToolResult<any>> {
  const { action, args } = params;
  const executor = ensureExecutor(ctx);
  const metaResult = handleBashMetaCommands(executor, action, args);
  if (metaResult) return metaResult;
  try {
    const result = await executor.execute(action, args, signal, onUpdate);
    return bashActionResult(action, result);
  } catch (error: any) {
    return bashActionError(action, error);
  }
}

/** The header lines of a rendered bash result. */
function renderBashHeader(result: any, theme: Theme): string[] {
  const details = result.details || {};
  const lines: string[] = [];
  if (details.cached) lines.push(theme.fg('dim', '[CACHED]'));
  if (details.duration) lines.push(theme.fg('dim', `${details.duration}ms`));
  return lines;
}

function renderBashResult(
  result: any,
  options: { expanded: boolean; isPartial: boolean },
  theme: Theme,
  _context?: any
): any {
  const details = result.details || {};
  if (options.isPartial) return new Text(`Executing ${details.action || '...'}`);
  if (result.isError) return new Text(`❌ ${details.action || 'Error'}: ${details.error || ''}`);
  const lines = renderBashHeader(result, theme);
  if (result.content?.[0]?.text) lines.push(result.content[0].text);
  return new Text(lines.join('\n'));
}

let actionExecutor: BashActionExecutor | null = null;

export function createBashActionTool(): ToolDefinition {
  return {
    name: 'bash_action',
    label: 'Bash Action',
    description:
      'Execute bash commands and find files. ' +
      'shell: arbitrary bash (rate limited 5/min, no cache). ' +
      'glob: find files by pattern (cached 10s). ' +
      "Use 'shell' with caution - runs ANY command!",
    promptSnippet: `# Bash Action - Minimal bash executor\nbash_action({ action: 'shell', args: { command: 'ls -la' } })\nbash_action({ action: 'glob', args: { pattern: '**/*.ts' } })`,
    promptGuidelines: BASH_TOOL_PROMPT_GUIDELINES,
    parameters: BASH_TOOL_PARAMETERS,
    execute: executeBashAction,
    renderResult: renderBashResult,
  };
}

// ============================================================================
// 5. BUILTIN ACTIONS
// ============================================================================

// Import glob action
import {
  schema as globSchema,
  buildCommand as globBuildCommand,
  render as globRender,
} from './bash-actions/glob-action.js';

function registerBuiltinActions(executor: BashActionExecutor): void {
  executor.registerAction({
    name: 'shell',
    description: '⚠️ DANGEROUS: Execute arbitrary bash command. Rate limited 5/min, timeout 30s.',
    schema: Type.Object({
      command: Type.String({ description: 'Any bash command' }),
      timeout: Type.Optional(Type.Number({ description: 'Override timeout (ms)' })),
    }),
    buildCommand: (args) => args.command,
    options: { cache: { ttl: 0 }, rateLimit: { max: 5, windowMs: 60000 }, timeout: 30000 },
  });
  executor.registerAction({
    name: 'glob',
    description: 'Find files by glob pattern (supports **). Cached 10s, timeout 15s.',
    schema: globSchema,
    buildCommand: globBuildCommand,
    render: globRender,
    options: { cache: { ttl: 10000 }, timeout: 15000 },
  });
}

// ============================================================================
// 6. REGISTRATION
// ============================================================================

export function registerBashAction(api: ExtensionAPI): void {
  const tool = createBashActionTool();
  api.registerTool(tool);
}

export default {
  registerBashAction,
  BashActionExecutor,
  createBashActionTool,
};
