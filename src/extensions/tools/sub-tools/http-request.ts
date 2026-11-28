/**
 * Shared validation for HTTP requests.
 *
 * The HTTP sub-tool and the sub-tool loader both build curl commands, so the
 * validation of the external input lives in exactly one place.
 */

/** The HTTP methods the tool supports. */
export const HTTP_METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD"] as const;

/** The methods that may carry a request body. */
export const BODY_METHODS = ["POST", "PUT", "PATCH"] as const;

/** Default timeout of a request in seconds. */
export const DEFAULT_TIMEOUT_SECONDS = 30;

/** Upper bound of the request timeout in seconds. */
export const MAX_TIMEOUT_SECONDS = 300;

/** The validated parameters of an HTTP request. */
export interface HttpRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: unknown;
  timeout: number;
  insecure: boolean;
  user?: string;
  verbose: boolean;
}

/** Keep only the header entries whose name and value are strings. */
export function normalizeHeaders(headers: unknown): Record<string, string> {
  if (!headers || typeof headers !== "object") return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (typeof key === "string" && typeof value === "string") result[key] = value;
  }
  return result;
}

/** Validate the URL and reject every scheme except http and https. */
export function validateUrl(url: unknown): string {
  if (typeof url !== "string" || url.trim().length === 0) {
    throw new Error("Missing required parameter: url");
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported URL scheme: ${parsed.protocol} (only http and https are allowed)`);
  }
  return url;
}

/** Validate the method against the supported list. */
export function validateMethod(method: unknown): string {
  const normalized = typeof method === "string" && method.length > 0 ? method.toUpperCase() : "GET";
  if (!(HTTP_METHODS as readonly string[]).includes(normalized)) {
    const requested = typeof method === "string" ? method : String(method);
    throw new Error(`Unsupported HTTP method: ${requested} (supported: ${HTTP_METHODS.join(", ")})`);
  }
  return normalized;
}

/** Clamp the timeout into the supported range. */
export function validateTimeout(timeout: unknown): number {
  if (typeof timeout !== "number" || !Number.isFinite(timeout) || timeout <= 0) {
    return DEFAULT_TIMEOUT_SECONDS;
  }
  return Math.min(Math.floor(timeout), MAX_TIMEOUT_SECONDS);
}

/** Validate and normalize every parameter of an HTTP request. */
export function parseHttpRequest(args: unknown): HttpRequest {
  const source = (args ?? {}) as Record<string, unknown>;
  return {
    method: validateMethod(source.method),
    url: validateUrl(source.url),
    headers: normalizeHeaders(source.headers),
    body: source.body,
    timeout: validateTimeout(source.timeout),
    insecure: source.insecure === true,
    user: typeof source.user === "string" && source.user.length > 0 ? source.user : undefined,
    verbose: source.verbose === true,
  };
}
