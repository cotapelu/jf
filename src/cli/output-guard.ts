import { EventEmitter } from "node:events";

/** A writable stream that can emit errors (process.stdout / process.stderr). */
export interface OutputStreamLike extends EventEmitter {
  write?: (chunk: string) => unknown;
}

/** True when the error is the standard "consumer closed the pipe" condition. */
export function isBrokenPipeError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  return (error as NodeJS.ErrnoException).code === "EPIPE";
}

/**
 * Protect the process from an unhandled `error` event when the consumer closes
 * the pipe early (`jf session list | head`). A broken pipe is a normal end of
 * output, not a crash; any other stream error is reported as a failure.
 */
export function guardOutputStreams(
  streams: OutputStreamLike[] = [process.stdout, process.stderr],
  exit: (code: number) => void = (code) => process.exit(code),
): void {
  for (const stream of streams) {
    stream.on("error", (error: unknown) => {
      exit(isBrokenPipeError(error) ? 0 : 1);
    });
  }
}
