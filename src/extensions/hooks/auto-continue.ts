#!/usr/bin/env node
import { createLogger } from "../utils/logger.js";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { AutoContinueController } from "./auto-continue-controller.js";
import { getIdleMessage } from "./auto-continue-reminder.js";

// Create logger for this hook
const logger = createLogger("AutoContinue");

/**
 * Register the `/gnpi` command and the idle timer that keeps the agent
 * working without further input.
 */
export default function (pi: ExtensionAPI): any {
  logger.stderr("Extension loaded - registering /gnpi command");

  const controller = new AutoContinueController(pi, { getMessage: getIdleMessage });

  pi.registerCommand("gnpi", {
    description: "Toggle auto-continue: /gnpi [on|off|seconds]",
    handler: async (args: string, ctx: ExtensionContext) => {
      controller.applyCommand(args, ctx);
    },
  });

  pi.on("agent_end", () => controller.handleIdleSignal());
  pi.on("session_compact", () => controller.handleIdleSignal());
  pi.on("session_shutdown", () => controller.handleShutdown());

  // Return empty object to satisfy extension discovery
  return {};
}
