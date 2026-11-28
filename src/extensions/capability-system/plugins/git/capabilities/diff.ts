#!/usr/bin/env node
/**
 * git.diff capability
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
  revision: Type.Optional(Type.String({ description: "Revision to diff against (default: HEAD)" }))
}, { additionalProperties: false });

export async function execute(params: { revision?: string } = {}, ctx: any): Promise<any> {
  const revision = params.revision || "HEAD";
  try {
    assertGitIdentifier('revision', revision);
    const result = await runGit(ctx, ["diff", revision, "--color=never"]);
    if (result.code !== 0) return gitFailure('diff', result.stderr, result.code);
    const output = result.stdout || "(no changes)";
    return gitSuccess(output, { revision, lines: output.split('\n').length });
  } catch (error: unknown) {
    return gitError(errorMessage(error));
  }
}

export default { execute, schema };
