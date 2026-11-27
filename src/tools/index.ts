/**
 * Custom Tools Registry
 *
 * Re-exports from builtin-tools and custom modules.
 * Provides single entry point for all tool definitions.
 */
/* eslint-disable @typescript-eslint/no-unused-vars */
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { getTimeTool } from './time/index.js';
import { codebaseIndexTool } from './indexer/index.js';
import { compactContextTool } from './compaction/index.js';
import { createSessionTool, initializeSessionTool, resetSessionTool as resetSessionToolInternal, } from './session/index.js';
import { createMultiAgentTool } from './multi-agent/index.js';
import { skillTool } from './skills/index.js';
import { registerAllBuiltinTools } from './builtin-tools.js';
import { logger } from "../logger.js";

// Re-export tools for convenience
export { getTimeTool } from './time/index.js';
export { codebaseIndexTool } from './indexer/index.js';
export { initializeSessionTool, createSessionTool } from './session/index.js';
export { createMultiAgentTool } from './multi-agent/index.js';
export { compactContextTool } from './compaction/index.js';
export { skillTool } from './skills/index.js';
export { registerAllBuiltinTools } from './builtin-tools.js';

/**
 * Register session tool (manager initializes lazily on first use)
 */
export function registerSessionTool(): ToolDefinition[] {
	// Defer initialization until tool execution (lazy)
	return [createSessionTool()];
}

/**
 * Register multi-agent tool
 */
export function registerMultiAgentTool(): ToolDefinition[] {
	return [createMultiAgentTool()];
}

/**
 * Register all custom (non-builtin) tools
 */
export function registerAllCustomTools(): ToolDefinition[] {
	return [getTimeTool, codebaseIndexTool, compactContextTool, skillTool, ...registerMultiAgentTool(), ...registerSessionTool()];
}

/**
 * OpenAI-compatible function-name rule enforced by providers such as
 * NVIDIA NIM: only a-z, A-Z, 0-9, underscores and dashes are allowed.
 * A dotted name otherwise fails the very first model call with
 * 400 "Validation: Function at index N has an invalid name".
 */
const VALID_TOOL_NAME = /^[A-Za-z0-9_-]+$/;

/**
 * Warn at registration time for tool names that providers would reject,
 * turning a cryptic provider 400 into an actionable startup warning.
 */
export function warnOnInvalidToolNames(tools: ToolDefinition[]): void {
	for (const tool of tools.filter((t) => !VALID_TOOL_NAME.test(t.name))) {
		logger.warn(
			`[JF] Tool name "${tool.name}" is invalid for OpenAI-compatible providers (allowed: a-z, A-Z, 0-9, _, -)`,
		);
	}
}

/**
 * Combined: ALL tools (built-in via all factories + custom)
 */
export function registerAllBuiltinAndCustomTools(cwd: string): ToolDefinition[] {
	const tools = [...registerAllBuiltinTools(cwd), ...registerAllCustomTools()];
	warnOnInvalidToolNames(tools);
	return tools;
}

/**
 * Reset session tool (useful for testing)
 */
export function resetSessionTool(): void {
	resetSessionToolInternal();
}
