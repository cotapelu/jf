#!/usr/bin/env node
/**
 * git.push capability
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
  branch: Type.Optional(Type.String({ description: "Branch to push (default: current)" })),
  setUpstream: Type.Optional(Type.Boolean({ description: "Set upstream tracking" }))
}, { additionalProperties: false });

/** The argument vector of a push. */
function buildPushArgs(remote: string, branch?: string, setUpstream?: boolean): string[] {
  assertGitIdentifier('remote', remote);
  if (branch) assertGitIdentifier('branch', branch);
  const args = ["push"];
  if (setUpstream) args.push("-u");
  args.push(remote);
  if (branch) args.push(branch);
  return args;
}

export async function execute(params: { remote?: string; branch?: string; setUpstream?: boolean }, ctx: any): Promise<any> {
  const { remote = "origin", branch, setUpstream } = params;
  try {
    const result = await runGit(ctx, buildPushArgs(remote, branch, setUpstream));
    if (result.code !== 0) return gitFailure('push', result.stderr, result.code);
    const target = `✅ Pushed to ${remote}${branch ? `/${branch}` : ''}`;
    return gitSuccess(result.stdout || target, { remote, branch, setUpstream });
  } catch (error: unknown) {
    return gitError(errorMessage(error));
  }
}

export default { execute, schema };
