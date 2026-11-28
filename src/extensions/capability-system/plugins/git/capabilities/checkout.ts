#!/usr/bin/env node
/**
 * git.checkout capability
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
  branch: Type.String({ description: "Branch name to checkout" }),
  create: Type.Optional(Type.Boolean({ description: "Create new branch if not exists" }))
}, { additionalProperties: false });

export async function execute(params: { branch: string; create?: boolean }, ctx: any): Promise<any> {
  const { branch, create } = params;
  try {
    assertGitIdentifier('branch', branch);
    const args = ["checkout"];
    if (create) args.push("-b");
    args.push(branch);

    const result = await runGit(ctx, args);
    if (result.code !== 0) return gitFailure('checkout', result.stderr, result.code);
    return gitSuccess(result.stdout || `Switched to ${branch}`, {
      branch,
      created: create || false,
    });
  } catch (error: unknown) {
    return gitError(errorMessage(error));
  }
}

export default { execute, schema };
