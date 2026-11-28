#!/usr/bin/env node

/**
 * HTTP Sub-Tool
 * Web requests with structured API (cleaner than raw curl)
 */

import { Type } from "typebox";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  BODY_METHODS,
  type HttpRequest,
  parseHttpRequest,
} from "./http-request.js";

export const httpSchema = Type.Object({
  method: Type.Optional(Type.String({ description: "GET, POST, PUT, DELETE, PATCH (default: GET)" })),
  url: Type.String({ description: "URL to request" }),
  headers: Type.Optional(Type.Record(Type.String(), Type.String())),
  body: Type.Optional(Type.Any({ description: "Request body (will be JSON stringified if object)" })),
  timeout: Type.Optional(Type.Number({ description: "Timeout in seconds (default: 30)" })),
  insecure: Type.Optional(Type.Boolean()),
  user: Type.Optional(Type.String()),
  verbose: Type.Optional(Type.Boolean()),
});

/** The result shape of the tool. */
interface HttpToolResult {
  content: Array<{ type: "text"; text: string }>;
  details: Record<string, unknown> | undefined;
  isError: boolean;
}

/** The result of a failed request. */
function errorResult(message: string): HttpToolResult {
  return { content: [{ type: "text", text: message }], details: undefined, isError: true };
}

/**
 * Write the request body into a private temporary file.
 *
 * The directory is created with `mkdtemp` (exclusive and unpredictable) and
 * the file with mode 0600, so a local attacker cannot pre-create the path and
 * redirect the body to another file.
 */
async function writeBodyFile(request: HttpRequest): Promise<string | null> {
  if (!request.body || !(BODY_METHODS as readonly string[]).includes(request.method)) {
    return null;
  }
  const body = typeof request.body === "string" ? request.body : JSON.stringify(request.body);
  const directory = await fs.mkdtemp(path.join(tmpdir(), "jf-curl-"));
  const filePath = path.join(directory, "body.json");
  await fs.writeFile(filePath, body, { encoding: "utf8", mode: 0o600 });
  return filePath;
}

/** Remove the temporary body file and its directory. */
async function removeBodyFile(filePath: string | null): Promise<void> {
  if (!filePath) return;
  try {
    await fs.rm(path.dirname(filePath), { recursive: true, force: true });
  } catch {
    // The request already finished; a leftover file must not fail the call.
  }
}

/** Build the curl arguments of a request. */
export function buildCurlArgs(request: HttpRequest, bodyFile: string | null): string[] {
  const args: string[] = ["-sS"];
  if (request.method !== "GET") args.push("-X", request.method);
  for (const [key, value] of Object.entries(request.headers)) {
    args.push("-H", `${key}: ${value}`);
  }
  if (bodyFile) args.push("--data", `@${bodyFile}`);
  args.push("--max-time", String(request.timeout));
  if (request.insecure) args.push("-k");
  if (request.user) args.push("-u", request.user);
  if (request.verbose) args.push("-v");
  args.push(request.url);
  return args;
}

/** Run the request and map the curl result to the tool result. */
async function runRequest(
  request: HttpRequest,
  cwd: string,
  signal: AbortSignal | undefined,
  ctx: any,
): Promise<HttpToolResult> {
  const bodyFile = await writeBodyFile(request);
  try {
    const curlArgs = buildCurlArgs(request, bodyFile);
    const result = await ctx.exec("curl", curlArgs, { cwd, signal });
    return {
      content: [{ type: "text", text: result.stdout || result.stderr }],
      details: { exitCode: result.code, killed: result.killed, url: request.url, method: request.method },
      isError: result.code !== 0,
    };
  } finally {
    await removeBodyFile(bodyFile);
  }
}

export async function executeHttp(
  args: any,
  cwd: string,
  signal?: AbortSignal,
  ctx?: any,
): Promise<HttpToolResult> {
  let request: HttpRequest;
  try {
    request = parseHttpRequest(args);
  } catch (error: any) {
    return errorResult(`HTTP error: ${error.message}`);
  }
  try {
    return await runRequest(request, cwd, signal, ctx);
  } catch (error: any) {
    return errorResult(`HTTP error: ${error.message}`);
  }
}
