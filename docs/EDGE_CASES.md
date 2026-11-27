# Edge Case Catalogue (GOAL.md §2, §4.6)

> Domain-specific edge cases for `jf` (Pi coding agent SDK + CLI). Each entry states the **input**, the **expected behaviour**, and the **automated test** that proves it.
> New edge cases found during an audit are added here in the same cycle that fixes them.

## 1. CLI argument parsing (`src/cli/args.ts`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 1.1 | `jf --help` | Usage on stdout, exit 0, nothing on stderr | `src/tests/cli.test.ts` |
| 1.2 | `jf --version` | Prints the package version, exit 0 | `src/tests/cli.test.ts` |
| 1.3 | `jf --bogus` | Unknown option rejected, exit 1, actionable message | `src/tests/cli.test.ts` |
| 1.4 | `jf ""` (empty prompt) | Treated as no prompt → interactive mode, not an empty run | `src/tests/cli.test.ts` |
| 1.5 | `jf --print "x" --mode json` | JSON stream mode; conflicting flags resolved deterministically | `src/tests/cli.test.ts` |
| 1.6 | `jf --session <unknown-id>` | Fails with "session not found", exit 1, no partial runtime start | `src/tests/cli.test.ts` |
| 1.7 | `jf session delete <id>` without `--yes` | Refuses, exit 1, session untouched | `src/tests/cli.test.ts` |
| 1.8 | `jf session delete <id> --yes` for an unknown id | Reports "not found", exit 1, no crash | `src/tests/cli.test.ts` |
| 1.9 | Arguments containing spaces, quotes or newlines | Passed through verbatim (no shell re-parsing) | `src/tests/cli.test.ts` |

## 2. Session storage (`src/cli/session-store.ts`, `src/tools/session/`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 2.1 | Session directory for a path containing spaces/dots | Encoded exactly like the SDK (`--<encoded-cwd>--`) | `src/tests/cli.test.ts` |
| 2.2 | No sessions on disk | Empty list, exit 0, no error | `src/tests/cli.test.ts` |
| 2.3 | Corrupted/partial `.jsonl` session file | Listed but reported as unreadable; the CLI does not crash | `src/tests/cli.test.ts` |
| 2.4 | `--all` across all project directories | Lists every session, clearly marked by project | `src/tests/cli.test.ts` |
| 2.5 | Deleting a session while it is the active one | Refused or deactivated first, never leaving a dangling pointer | `src/tests/cli.test.ts` |
| 2.6 | Concurrent session creation | Serialised through the session mutex; no duplicate ids | `src/tools/session/__tests__/` |

## 3. Capability plugins (`src/extensions/capability-system/`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 3.1 | Manifest references `capabilities/x.ts`, compiled `.js` present, source absent (published package) | The compiled module is imported | `src/tests/package-hygiene.test.ts` |
| 3.2 | Manifest references a missing module | Capability load error is captured per plugin; other plugins still load | `src/extensions/capability-system/__tests__/` |
| 3.3 | Plugin folder without `manifest.json` | Folder ignored, loader continues | `src/extensions/capability-system/__tests__/` |
| 3.4 | Capability throws during execution | Error converted to `isError` result with the capability id, no unhandled rejection | `src/extensions/capability-system/__tests__/` |
| 3.5 | Two plugins expose the same capability id | Last registration wins and is reported in loader statistics | `src/extensions/capability-system/__tests__/` |
| 3.6 | Plugin directory deleted while watching | Watcher removes the plugin instead of throwing | `src/extensions/capability-system/__tests__/` |

## 4. Repository analysis capabilities (`plugins/codebase`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 4.1 | Empty file / whitespace-only file | Zero metrics, no division by zero | `src/extensions/capability-system/plugins/codebase/__tests__/` |
| 4.2 | File with syntax errors | AST capability reports the error, other files still analysed | `.../codebase/__tests__/` |
| 4.3 | Very large file (>10 MB) | Bounded by the configured limits, worker does not exhaust memory | `.../codebase/__tests__/` |
| 4.4 | Circular imports between modules | Dependency-tree capability terminates and reports the cycle | `.../codebase/__tests__/` |
| 4.5 | Symlink loop in the workspace | Traversal stops at the visited-set boundary | `.../codebase/__tests__/` |
| 4.6 | Unreadable file (permissions) | Capability reports the file as unreadable and continues | `.../codebase/__tests__/` |

## 5. Git capabilities (`plugins/git`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 5.1 | Not inside a git repository | Explicit "not a git repository" message, no stack trace | `.../git/__tests__/` |
| 5.2 | Empty repository (no commits) | `git log` returns an empty result, not an error | `.../git/__tests__/` |
| 5.3 | Detached HEAD | Reported as-is; branch-dependent commands fail clearly | `.../git/__tests__/` |
| 5.4 | Paths with spaces or unicode | Passed as argument arrays, never shell-interpolated | `.../git/__tests__/` |
| 5.5 | Command timeout | Cancelled with a timeout error, no orphaned process | `.../git/__tests__/` |

## 6. Build and packaging (`src/tools/release/`, `Makefile`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 6.1 | JavaScript asset with a `.ts` sibling | The `.js` twin is not copied (compiled output wins) | `src/tests/package-hygiene.test.ts` |
| 6.2 | JavaScript-only runtime asset (`parserWorker.js`) | Copied into `dist/` | `src/tests/package-hygiene.test.ts` |
| 6.3 | Tarball containing `src/`, tests or `evo-test-*` fixtures | Packaging audit fails with the offending paths listed | `src/tests/package-hygiene.test.ts` |
| 6.4 | Tarball larger than 700 entries | Packaging audit fails | `src/tests/package-hygiene.test.ts` |
| 6.5 | Build leaves a `.ts` source in `dist/` | Gate 4 fails | `src/tests/quality-gates.test.ts` |
| 6.6 | `npm run build` regenerating `custom-models.generated.ts` | The generated file is restored byte-identically by the release operator | release procedure |

## 7. Provider model catalogue (`src/extensions/providers/models/`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 7.1 | models.dev API unreachable | Generator fails with a clear error; the previous catalogue stays intact | `scripts/generate-custom-models.ts` |
| 7.2 | API returns an empty model list | Generator writes an empty catalogue rather than a corrupt file | `scripts/generate-custom-models.ts` |
| 7.3 | Provider with duplicate model ids | Last occurrence wins deterministically | `scripts/generate-custom-models.ts` |
| 7.4 | Unknown provider entry in the API payload | Ignored with a warning, no crash | `scripts/generate-custom-models.ts` |

## 8. Security tooling (`src/tools/security/`)

| # | Input | Expected behaviour | Test |
|---|---|---|---|
| 8.1 | Secret-looking string in a test fixture | Ignored when marked with `jf-allow-secret` | `src/tests/secret-scan.test.ts` |
| 8.2 | Binary or >1 MB file | Skipped (no false positives, no OOM) | `src/tests/secret-scan.test.ts` |
| 8.3 | `node_modules/`, `dist/`, `coverage/` | Skipped | `src/tests/secret-scan.test.ts` |
| 8.4 | Compliance matrix missing a standard or date | Compliance gate exits non-zero with the gap listed | `src/tests/quality-gates.test.ts` |
| 8.5 | Private-key block split across lines | Detected | `src/tests/secret-scan.test.ts` |

## 9. Concurrency and resources (GOAL.md §4.6)

| # | Scenario | Expected behaviour | Test |
|---|---|---|---|
| 9.1 | Two CLI invocations at the same time | Independent processes, no shared state corruption | manual |
| 9.2 | Session registry mutation during a read | Snapshot semantics; readers see a consistent state | `src/tools/session/__tests__/` |
| 9.3 | Worker process crash during AST analysis | Parent reports the failure, no zombie process | `.../codebase/__tests__/` |
| 9.4 | Lock held while an exception is thrown | Lock released in a `finally` block | `src/tools/session/__tests__/` |

## Related documents

- `docs/SYSTEM_AUDIT_TEMPLATE.md` — audit dimensions and report format
- `docs/TESTING_PIPELINE.md` — gate-by-gate pipeline description
- `docs/SIGN_OFF_CHECKLIST.md` — release approvals
- `docs/AGENT_METRICS.md` — per-cycle evidence
