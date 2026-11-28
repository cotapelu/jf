#!/usr/bin/env node
/**
 * git.log capability
 */

import { Type } from "typebox";
import { errorMessage, gitError, gitFailure, gitSuccess, runGit } from "./git-command.js";

export const schema = Type.Object({
  count: Type.Optional(Type.Number({ minimum: 1, maximum: 100, default: 10 }))
}, { additionalProperties: false });

/** The number of commits to show, inside the documented range. */
function resolveCount(count?: number): number {
  if (!count || !Number.isFinite(count)) return 10;
  return Math.min(Math.max(Math.trunc(count), 1), 100);
}

export async function execute(params: { count?: number } = {}, ctx: any): Promise<any> {
  try {
    const count = resolveCount(params.count);
    const result = await runGit(ctx, ["log", `-${count}`, "--oneline", "--graph", "--decorate"]);
    if (result.code !== 0) return gitFailure('log', result.stderr, result.code);
    const listed = result.stdout.split('\n').filter(Boolean).length;
    return gitSuccess(result.stdout, { count: listed });
  } catch (error: unknown) {
    return gitError(errorMessage(error));
  }
}

export default { execute, schema };
