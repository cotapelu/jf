import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { join } from "node:path";
import { readFile } from "node:fs/promises";

/** Report a read failure through the UI with an actionable message. */
function notifyReadError(ctx: ExtensionContext, err: unknown): void {
  if (!(err instanceof Error)) {
    ctx.ui.notify(`Unexpected error: ${String(err)}`, "error");
    return;
  }
  const code = (err as NodeJS.ErrnoException).code;
  if (code === "ENOENT") {
    ctx.ui.notify("GOAL.md not found in project root.", "error");
    return;
  }
  ctx.ui.notify(`Error reading GOAL.md: ${err.message}`, "error");
}

/**
 * `/goal` — send the content of `GOAL.md` from the project root to the
 * conversation.
 */
export function createGoalCommand(pi: ExtensionAPI) {
  return {
    description: "Send GOAL.md content to the conversation",
    handler: async (_argsString: string, ctx: ExtensionContext) => {
      const goalPath = join(ctx.cwd, "GOAL.md");
      try {
        const content = await readFile(goalPath, "utf-8");
        pi.sendUserMessage(content);
      } catch (err) {
        notifyReadError(ctx, err);
      }
    },
  };
}
