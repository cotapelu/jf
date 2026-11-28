#!/usr/bin/env node
/**
 * git.commit capability
 */

import { Type } from "typebox";
import { errorMessage, gitError, gitFailure, gitSuccess, runGit } from "./git-command.js";

export const schema = Type.Object({
  message: Type.String({ description: "Commit message" }),
  all: Type.Optional(Type.Boolean({ description: "Stage all changes (git commit -a)" })),
  amend: Type.Optional(Type.Boolean({ description: "Amend previous commit" }))
}, { additionalProperties: false });

/** The argument vector of a commit. */
function buildCommitArgs(params: { message: string; all?: boolean; amend?: boolean }): string[] {
  const args = ["commit"];
  if (params.all) args.push("-a");
  if (params.amend) args.push("--amend");
  args.push("-m", params.message);
  return args;
}

export async function execute(params: { message: string; all?: boolean; amend?: boolean }, ctx: any): Promise<any> {
  try {
    const result = await runGit(ctx, buildCommitArgs(params));
    if (result.code !== 0) return gitFailure('commit', result.stderr, result.code);
    return gitSuccess(result.stdout || "✅ Committed", {
      message: params.message,
      all: params.all,
      amend: params.amend,
    });
  } catch (error: unknown) {
    return gitError(errorMessage(error));
  }
}

export default { execute, schema };
