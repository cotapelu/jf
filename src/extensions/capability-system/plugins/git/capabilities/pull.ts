#!/usr/bin/env node
/**
 * git.pull capability
 */

import { Type } from "typebox";
import {
  assertGitIdentifier,
  errorMessage,
  gitError,
  gitFailure,
  gitSuccess,
  runGit,
} from "./git-command.js";

export const schema = Type.Object({
  remote: Type.Optional(Type.String({ description: "Remote name (default: origin)" })),
  branch: Type.Optional(Type.String({ description: "Branch to pull (default: current)" }))
}, { additionalProperties: false });

/** The argument vector of a pull. */
function buildPullArgs(remote: string, branch?: string): string[] {
  assertGitIdentifier('remote', remote);
  if (branch) assertGitIdentifier('branch', branch);
  const args = ["pull", remote];
  if (branch) args.push(branch);
  return args;
}

export async function execute(params: { remote?: string; branch?: string }, ctx: any): Promise<any> {
  const { remote = "origin", branch } = params;
  try {
    const result = await runGit(ctx, buildPullArgs(remote, branch));
    if (result.code !== 0) return gitFailure('pull', result.stderr, result.code);
    const target = `✅ Pulled from ${remote}${branch ? `/${branch}` : ''}`;
    return gitSuccess(result.stdout || target, { remote, branch });
  } catch (error: unknown) {
    return gitError(errorMessage(error));
  }
}

export default { execute, schema };
