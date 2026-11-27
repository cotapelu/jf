import { describe, expect, it } from "vitest";
import { getAgentDir, SessionManager } from "@earendil-works/pi-coding-agent";
import { projectSessionRoot } from "../cli/session-store.js";

/**
 * The CLI replicates the SDK's per-project session directory encoding. If the
 * SDK changes it, `jf session list` would silently show nothing while the TUI
 * keeps working — this test pins the two implementations together.
 */
describe("sdk session directory encoding", () => {
  it("matches the SDK default session directory for the current working directory", () => {
    const sdkDirectory = SessionManager.create(process.cwd()).getSessionDir();
    const cliDirectory = projectSessionRoot(getAgentDir(), process.cwd());

    expect(cliDirectory).toBe(sdkDirectory);
  });

  it("matches the SDK directory for a path with spaces and dots", () => {
    const cwd = "/tmp/jf project.v2";
    const sdkDirectory = SessionManager.create(cwd).getSessionDir();
    const cliDirectory = projectSessionRoot(getAgentDir(), cwd);

    expect(cliDirectory).toBe(sdkDirectory);
  });

  it("keeps the encoded directory inside the agent session root", () => {
    const directory = projectSessionRoot(getAgentDir(), process.cwd());

    expect(directory.startsWith(getAgentDir())).toBe(true);
    expect(directory).toContain("sessions");
  });
});
