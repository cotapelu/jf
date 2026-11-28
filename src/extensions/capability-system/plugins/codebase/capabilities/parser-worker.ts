import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "worker_threads";

/** Timeout of a single parser worker. */
const PARSER_TIMEOUT_MS = 10_000;

/** Resolve the parsed AST or reject with the parser error. */
function resolveOrReject(
  msg: any,
  content: string,
  resolve: (value: any) => void,
  reject: (reason: Error) => void,
): void {
  if (msg.error) {
    // The content length tells an empty or truncated source file apart from a
    // genuine syntax error.
    reject(new Error(`${msg.error} (content length ${content.length})`));
    return;
  }
  resolve(msg.ast);
}

/** State of a running parser worker. */
interface WorkerState {
  settled: boolean;
  timeout?: ReturnType<typeof setTimeout>;
}

/** Settle the worker promise exactly once and stop the worker. */
function settle(state: WorkerState, worker: Worker, action: () => void): void {
  if (state.settled) return;
  state.settled = true;
  if (state.timeout) clearTimeout(state.timeout);
  void worker.terminate();
  action();
}

/**
 * Parse source code in a worker thread.
 *
 * The promise settles exactly once: on the parser message, on a worker error,
 * on an early worker exit or on the timeout. A worker that dies without a
 * message used to leave the caller waiting for the full timeout.
 */
export function parseInWorker(content: string, workerFile = "parserWorker.js"): Promise<any> {
  const workerPath = path.join(path.dirname(fileURLToPath(import.meta.url)), workerFile);
  return new Promise((resolve, reject) => {
    const worker = new Worker(workerPath, { workerData: { content } });
    const state: WorkerState = { settled: false };
    state.timeout = setTimeout(() => {
      settle(state, worker, () => reject(new Error(`Parser timeout after ${PARSER_TIMEOUT_MS}ms`)));
    }, PARSER_TIMEOUT_MS);
    worker.on("message", (msg: any) => {
      settle(state, worker, () => resolveOrReject(msg, content, resolve, reject));
    });
    worker.on("error", (err) => settle(state, worker, () => reject(new Error(String(err)))));
    worker.on("exit", (code) => {
      settle(state, worker, () => reject(new Error(`Parser worker exited with code ${code}`)));
    });
  });
}
