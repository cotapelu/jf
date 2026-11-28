import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { executeHttp, buildCurlArgs } from "../extensions/tools/sub-tools/http.js";
import {
  DEFAULT_TIMEOUT_SECONDS,
  MAX_TIMEOUT_SECONDS,
  parseHttpRequest,
} from "../extensions/tools/sub-tools/http-request.js";

/** A fake execution context that records the command and its arguments. */
function fakeContext(result: Record<string, unknown> = {}) {
  const calls: Array<{ command: string; args: string[] }> = [];
  const ctx = {
    exec: async (command: string, args: string[]) => {
      calls.push({ command, args });
      return { stdout: "ok", stderr: "", code: 0, killed: false, ...result };
    },
  };
  return { ctx, calls };
}

describe("http request validation", () => {
  it("applies the defaults", () => {
    const request = parseHttpRequest({ url: "https://example.com" });

    expect(request.method).toBe("GET");
    expect(request.timeout).toBe(DEFAULT_TIMEOUT_SECONDS);
    expect(request.headers).toEqual({});
    expect(request.insecure).toBe(false);
    expect(request.verbose).toBe(false);
  });

  it("uppercases the method", () => {
    expect(parseHttpRequest({ url: "https://example.com", method: "post" }).method).toBe("POST");
  });

  it("rejects an unsupported method", () => {
    expect(() => parseHttpRequest({ url: "https://example.com", method: "TRACE" })).toThrow(
      /Unsupported HTTP method/,
    );
  });

  it("rejects a missing or malformed url", () => {
    expect(() => parseHttpRequest({})).toThrow(/Missing required parameter: url/);
    expect(() => parseHttpRequest({ url: "not a url" })).toThrow(/Invalid URL/);
  });

  it("rejects every scheme except http and https", () => {
    expect(() => parseHttpRequest({ url: "file:///etc/passwd" })).toThrow(/Unsupported URL scheme/);
    expect(() => parseHttpRequest({ url: "ftp://example.com/file" })).toThrow(/Unsupported URL scheme/);
  });

  it("clamps the timeout", () => {
    expect(parseHttpRequest({ url: "https://example.com", timeout: 10_000 }).timeout).toBe(
      MAX_TIMEOUT_SECONDS,
    );
    expect(parseHttpRequest({ url: "https://example.com", timeout: -1 }).timeout).toBe(
      DEFAULT_TIMEOUT_SECONDS,
    );
    expect(parseHttpRequest({ url: "https://example.com", timeout: "abc" }).timeout).toBe(
      DEFAULT_TIMEOUT_SECONDS,
    );
  });

  it("keeps only string headers", () => {
    const request = parseHttpRequest({
      url: "https://example.com",
      headers: { Accept: "application/json", broken: 42 },
    });

    expect(request.headers).toEqual({ Accept: "application/json" });
  });
});

describe("http sub-tool", () => {
  it("runs curl with the url of a GET request", async () => {
    const { ctx, calls } = fakeContext();

    const result = await executeHttp({ url: "https://example.com/api" }, "/tmp", undefined, ctx);

    expect(result.isError).toBe(false);
    expect(result.content[0].text).toBe("ok");
    expect(calls[0].command).toBe("curl");
    expect(calls[0].args).toContain("https://example.com/api");
    expect(calls[0].args).not.toContain("-X");
  });

  it("passes the headers, the timeout and the flags", async () => {
    const { ctx, calls } = fakeContext();

    await executeHttp(
      {
        url: "https://example.com",
        method: "PUT",
        headers: { Authorization: "Bearer token" },
        timeout: 12,
        insecure: true,
        user: "user:pass",
        verbose: true,
      },
      "/tmp",
      undefined,
      ctx,
    );

    const args = calls[0].args;
    expect(args).toContain("-X");
    expect(args).toContain("PUT");
    expect(args).toContain("Authorization: Bearer token");
    expect(args).toContain("--max-time");
    expect(args).toContain("12");
    expect(args).toContain("-k");
    expect(args).toContain("-u");
    expect(args).toContain("user:pass");
    expect(args).toContain("-v");
  });

  it("sends the body through a private temporary file", async () => {
    const { ctx, calls } = fakeContext();
    let bodyContent = "";
    let bodyPath = "";

    const capturingCtx = {
      exec: async (command: string, args: string[]) => {
        calls.push({ command, args });
        const dataIndex = args.indexOf("--data");
        bodyPath = args[dataIndex + 1].replace(/^@/, "");
        bodyContent = readFileSync(bodyPath, "utf8");
        return { stdout: "ok", stderr: "", code: 0, killed: false };
      },
    };

    await executeHttp(
      { url: "https://example.com", method: "POST", body: { hello: "world" } },
      "/tmp",
      undefined,
      capturingCtx,
    );

    expect(bodyContent).toBe('{"hello":"world"}');
    // The body lives in an exclusive directory, not in a predictable file name.
    expect(bodyPath).toContain("jf-curl-");
    expect(bodyPath).not.toContain("curl-data-");
    // The temporary file and its directory are removed after the request.
    expect(existsSync(bodyPath)).toBe(false);
  });

  it("rejects an invalid request before curl runs", async () => {
    const { ctx, calls } = fakeContext();

    const result = await executeHttp({ url: "file:///etc/passwd" }, "/tmp", undefined, ctx);

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Unsupported URL scheme");
    expect(calls).toHaveLength(0);
  });

  it("reports a failed request", async () => {
    const { ctx } = fakeContext({ stdout: "", stderr: "curl: (6) could not resolve host", code: 6 });

    const result = await executeHttp({ url: "https://example.com" }, "/tmp", undefined, ctx);

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("could not resolve host");
  });

  it("reports an execution error", async () => {
    const ctx = {
      exec: async () => {
        throw new Error("command not found");
      },
    };

    const result = await executeHttp({ url: "https://example.com" }, "/tmp", undefined, ctx);

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("HTTP error: command not found");
  });

  it("builds the curl arguments without a body file", () => {
    const request = parseHttpRequest({ url: "https://example.com" });

    expect(buildCurlArgs(request, null)).toEqual([
      "-sS",
      "--max-time",
      String(DEFAULT_TIMEOUT_SECONDS),
      "https://example.com",
    ]);
  });
});
