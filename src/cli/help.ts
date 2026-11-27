export function renderHelp(): string {
  return [
    "jf - Pi coding agent",
    "",
    "Usage:",
    "  jf                          Start the interactive agent",
    "  jf \"<prompt>\"              Run a prompt (interactive on a TTY, print mode otherwise)",
    "  jf --print \"<prompt>\"      Run a prompt non-interactively and exit",
    "  jf --continue               Resume the most recent session of this directory",
    "  jf --session <id|path>      Resume a specific session",
    "  jf --mode json \"<prompt>\"  Stream JSON events instead of text",
    "",
    "Session commands:",
    "  jf session list             List stored sessions",
    "  jf session info <id>        Show details of a session",
    "  jf session create           Create a new session in this directory",
    "  jf session switch <id>      Make a session the most recent one",
    "  jf session rename <id> <name>  Set the display name of a session",
    "  jf session tag <id> <tag>   Attach a tag to a session",
    "  jf session delete <id>      Delete a session (requires --yes)",
    "",
    "Other options:",
    "  jf --help                   Show this help",
    "  jf --version                Show the installed version",
  ].join("\n");
}

export function renderSessionHelp(): string {
  return [
    "Usage: jf session <command> [arguments]",
    "",
    "  list                      List stored sessions",
    "  info <id>                 Show details of a session",
    "  create [--name <name>]    Create a new session in this directory",
    "  switch <id>               Make a session the most recent one",
    "  rename <id> <name>        Set the display name of a session",
    "  tag <id> <tag> [--remove] Attach or remove a session tag",
    "  delete <id> --yes         Delete a session permanently",
    "  help                      Show this help",
  ].join("\n");
}
