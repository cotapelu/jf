import type { ExtensionAPI, ExtensionContext, PromptTemplate } from "@earendil-works/pi-coding-agent";
import { getBuiltinPrompt } from "./prompts/index.js";

/** Parse the raw command line into arguments. */
export type CommandArgsParser = (input: string) => string[];

/** Substitute the placeholders of a prompt template. */
export type PromptSubstituter = (content: string, args: string[]) => string;

/** Everything the `/prompt` command needs to run. */
export interface PromptCommandDeps {
  pi: ExtensionAPI;
  prompts: PromptTemplate[];
  parseArgs: CommandArgsParser;
  substituteArgs: PromptSubstituter;
}

/** Comma separated list of the available prompt names. */
function promptNames(prompts: PromptTemplate[]): string {
  return prompts.map((prompt) => prompt.name).join(", ");
}

/** Build the argument completions for the `/prompt` command. */
export function createPromptCompletions(prompts: PromptTemplate[]) {
  return (prefix: string) =>
    prompts
      .filter((prompt) => prompt.name.startsWith(prefix))
      .map((prompt) => ({
        label: prompt.name,
        value: prompt.name,
        description: prompt.description,
      }));
}

/** Tell the user which prompts are available. */
function notifyUsage(ctx: ExtensionContext, prompts: PromptTemplate[]): void {
  ctx.ui.notify(
    `Usage: /prompt <prompt-name> [args...]\nAvailable prompts: ${promptNames(prompts)}`,
    "warning",
  );
}

/** Tell the user that the requested prompt does not exist. */
function notifyUnknownPrompt(
  ctx: ExtensionContext,
  prompts: PromptTemplate[],
  promptName: string,
): void {
  ctx.ui.notify(`Prompt "${promptName}" not found. Available: ${promptNames(prompts)}`, "error");
}

/** Send the substituted prompt to the conversation. */
function sendPrompt(
  deps: PromptCommandDeps,
  content: string,
  args: string[],
  ctx: ExtensionContext,
): void {
  try {
    deps.pi.sendUserMessage(deps.substituteArgs(content, args));
  } catch (err) {
    if (err instanceof Error) {
      ctx.ui.notify(`Error: ${err.message}`, "error");
    } else {
      ctx.ui.notify(`Unexpected error: ${String(err)}`, "error");
    }
  }
}

/** Resolve the prompt and send it to the conversation. */
async function runPrompt(
  deps: PromptCommandDeps,
  argsString: string,
  ctx: ExtensionContext,
): Promise<void> {
  const args = deps.parseArgs(argsString);
  if (args.length === 0) {
    notifyUsage(ctx, deps.prompts);
    return;
  }
  const [promptName, ...promptArgs] = args;
  const prompt = getBuiltinPrompt(promptName);
  if (!prompt) {
    notifyUnknownPrompt(ctx, deps.prompts, promptName);
    return;
  }
  sendPrompt(deps, prompt.content, promptArgs, ctx);
}

/**
 * `/prompt` — run a built-in prompt with argument substitution.
 */
export function createPromptCommand(deps: PromptCommandDeps) {
  return {
    description: `Built-in prompts: ${promptNames(deps.prompts)}. Usage: /prompt <prompt-name> [args...]`,
    getArgumentCompletions: createPromptCompletions(deps.prompts),
    handler: async (argsString: string, ctx: ExtensionContext) => {
      await runPrompt(deps, argsString, ctx);
    },
  };
}
