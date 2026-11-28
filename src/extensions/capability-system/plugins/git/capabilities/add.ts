#!/usr/bin/env node
/**
 * git.add capability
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
  files: Type.Optional(Type.Array(Type.String(), { description: "File paths to stage" })),
  all: Type.Optional(Type.Boolean({ description: "Stage all changes (git add -A)" }))
}, {
  // Must have either files or all
  // Using conditional logic in execute
  additionalProperties: false
});

function buildGitAddArgs(params: { files?: string[]; all?: boolean }): string[] {
  if (params.all) {
    return ['add', '-A'];
  }
  if (params.files && params.files.length > 0) {
    for (const file of params.files) assertGitIdentifier('file', file);
    return ['add', '--', ...params.files];
  }
  throw new Error("Must specify either 'files' array or 'all: true'");
}

export async function execute(params: { files?: string[]; all?: boolean }, ctx: any): Promise<any> {
  try {
    const args = buildGitAddArgs(params);
    const result = await runGit(ctx, args);
    if (result.code !== 0) return gitFailure('add', result.stderr, result.code);
    const target = params.all ? 'all changes' : params.files?.join(', ') || '';
    return gitSuccess(`✅ Staged ${target}`, { files: params.files, all: params.all });
  } catch (error: unknown) {
    return gitError(errorMessage(error));
  }
}

export default { execute, schema };
