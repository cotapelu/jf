#!/usr/bin/env node
/**
 * Shared registration helper for the message renderers.
 *
 * The extension API only exposes `registerMessageRenderer` in recent versions
 * of the SDK; every renderer has to degrade gracefully when it is missing.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { Text } from "@earendil-works/pi-tui";

/** The callback signature the SDK expects for a message renderer. */
export type MessageRenderCallback = (msg: any, options: any, theme: any) => Text;

/** Register a message renderer when the extension API supports it. */
export function registerMessageRenderer(
  api: ExtensionAPI,
  type: string,
  render: MessageRenderCallback,
): void {
  if (typeof api.registerMessageRenderer !== "function") {
    return;
  }
  api.registerMessageRenderer(type, render);
}
