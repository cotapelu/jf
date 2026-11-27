import {
  awaitResult,
  listChildren,
  sendMessage,
  spawnChild,
  terminateChild,
} from "./parent-tools.js";

/** Parameters accepted by the `multi-agent` tool. */
export interface MultiAgentOperationParams {
  operation: string;
  type?: "llm" | "executor" | "test-runner" | "custom";
  mission?: string;
  context?: Record<string, unknown>;
  tools?: string[];
  childId?: string;
  message?: { type: string; payload?: unknown };
  timeoutMs?: number;
  status?: string;
  force?: boolean;
}

/** Result shape shared by every parent operation. */
export interface OperationResult {
  content: { type: string; text: string }[];
  details?: unknown;
}

type OperationHandler = (params: MultiAgentOperationParams) => Promise<OperationResult>;

/**
 * Validate the raw tool parameters.
 *
 * The tool is called from the model, so the payload is external input and has
 * to be checked before it reaches the runtime.
 */
export function parseOperationParams(params: unknown): MultiAgentOperationParams {
  if (!params || typeof params !== "object" || Array.isArray(params)) {
    throw new Error("Invalid multi-agent parameters: expected an object");
  }
  const candidate = params as MultiAgentOperationParams;
  if (typeof candidate.operation !== "string" || candidate.operation.length === 0) {
    throw new Error("Invalid multi-agent parameters: 'operation' is required");
  }
  return candidate;
}

async function runSpawnChild(params: MultiAgentOperationParams): Promise<OperationResult> {
  if (!params.mission) throw new Error("mission is required for spawn_child");
  return spawnChild({
    type: params.type ?? "llm",
    mission: params.mission,
    context: params.context,
    tools: params.tools,
  });
}

async function runSendMessage(params: MultiAgentOperationParams): Promise<OperationResult> {
  if (!params.childId) throw new Error("childId is required for send_message");
  if (!params.message) throw new Error("message is required for send_message");
  return sendMessage({ childId: params.childId, message: params.message as never });
}

async function runAwaitResult(params: MultiAgentOperationParams): Promise<OperationResult> {
  if (!params.childId) throw new Error("childId is required for await_result");
  return awaitResult({ childId: params.childId, timeoutMs: params.timeoutMs });
}

async function runListChildren(params: MultiAgentOperationParams): Promise<OperationResult> {
  return listChildren({ status: params.status as never });
}

async function runTerminateChild(params: MultiAgentOperationParams): Promise<OperationResult> {
  if (!params.childId) throw new Error("childId is required for terminate_child");
  return terminateChild({ childId: params.childId, force: params.force });
}

/** Every supported operation, keyed by the operation name. */
export const OPERATION_HANDLERS: Record<string, OperationHandler> = {
  spawn_child: runSpawnChild,
  send_message: runSendMessage,
  await_result: runAwaitResult,
  list_children: runListChildren,
  terminate_child: runTerminateChild,
};

/** Execute one operation and return its result. */
export async function executeOperation(
  params: MultiAgentOperationParams,
): Promise<OperationResult> {
  const handler = OPERATION_HANDLERS[params.operation];
  if (!handler) throw new Error(`Unknown operation: ${params.operation}`);
  return handler(params);
}
