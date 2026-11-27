# System Audit Template (GOAL.md §11)

> Mandatory template for the 10-dimension system audit that must pass **before** a change is verified (GOAL.md §11).
> Every completed evolution cycle records its audit in `docs/AGENT_METRICS.md` using the dimension list below.

## How to use this template

1. Copy the "Audit Report" section into the cycle entry of `docs/AGENT_METRICS.md`.
2. Audit **all ten dimensions**. Mark a dimension `N/A` only with a reason (jf is a TypeScript SDK/CLI: no database, no cache tier, no HTTP server).
3. Every finding needs a concrete test case (GOAL.md §11.2) before it can be closed.
4. Critical and high findings must reference a fix in `docs/TODO.md`.
5. The audit is a gate: a cycle is not "done" until the audit has no unresolved critical finding.

---

## 1. Business Logic Integrity

- [ ] Input validation on every public/external entry point (CLI args, tool params, file paths, env vars).
- [ ] No validation bypass (default values that skip checks, `as any` casts on external data).
- [ ] Dangerous assumptions documented (implicit dependencies, hidden ordering requirements).
- [ ] Edge-case logic explicit (empty, null, boundary, malformed, unicode paths).

## 2. End-to-End Flow Audit

Trace: `CLI argv → arg parser → command dispatch → runtime/session manager → tools/extensions → filesystem or SDK → response`.

- [ ] Every hop propagates errors (no silent `catch {}` on a user-visible path).
- [ ] Resources are released on failure (file handles, child processes, locks, watchers).
- [ ] Partial failure leaves the system in a recoverable state (no half-written session, no orphaned lock).
- [ ] The happy path was executed end-to-end at least once in the current cycle.

## 3. Concurrency & Race Conditions

- [ ] Shared state enumerated (registries, caches, counters, session maps).
- [ ] Synchronisation strategy explicit (mutex, queue, atomic operation, immutable snapshots).
- [ ] No lost update, double execution or dirty write in the touched flow.
- [ ] Lock ordering is documented and deadlock-free (single lock or strict order).
- [ ] All promise rejections are handled (no floating promise, no callback/promise mix).

## 4. Database & Data Integrity

- [ ] N/A — jf has no database. (State the reason explicitly when marking N/A.)

## 5. Caching & Consistency

- [ ] N/A — no distributed cache. Local caches (session registry, capability registry) are invalidated on the events that make them stale.

## 6. Idempotency

- [ ] Repeated execution of the same command produces the same result (list/info/analysis).
- [ ] Destructive operations require explicit confirmation (`jf session delete` requires `--yes`).
- [ ] No double-write side effects on retry (file writes are atomic or guarded).

## 7. Failure Scenarios

- [ ] Timeout: long-running operations are bounded (I/O timeout, abort signal).
- [ ] Disk full / permission denied: reported with an actionable message.
- [ ] Process crash mid-write: partial files are detectable and recoverable.
- [ ] Dependency outage: external SDK failure degrades to a clear error, not a hang.
- [ ] Unhandled exceptions cannot escape to the CLI (stable exit codes).

## 8. Security Audit (STRIDE + DREAD)

| Threat | Check |
|---|---|
| Spoofing | Session identity is explicit (`--session <id\|path>`), no implicit trust in filenames. |
| Tampering | Generated/compiled artifacts are verified; the tarball content is audited (Gate 26). |
| Repudiation | Structured logs with request/session identifiers; no silent failures. |
| Information disclosure | No secrets in source (Gate 14), no PII in logs, no dev files in the package. |
| Denial of service | No unbounded loops; file reads are size-bounded; session listing is a bounded walk. |
| Elevation of privilege | The CLI runs with the user's own permissions; no privilege escalation paths. |

- [ ] `npm audit --audit-level=high` → 0 vulnerabilities.
- [ ] Secret scan green.
- [ ] Command injection: no shell interpolation of untrusted input (`ctx.exec` receives argument arrays).
- [ ] Path traversal: file access stays inside the configured workspace.

## 9. Scalability Analysis

- [ ] Complexity is O(n) over the input; no O(n²) scans in the hot path.
- [ ] No N+1 file/process spawns (batch or single-pass instead).
- [ ] Memory is linear in the input and released after the operation.
- [ ] Blocking I/O is avoided in the event loop (async fs/process APIs).
- [ ] Measured p50 < 100 ms and p99 < 200 ms for the changed path (benchmark when applicable).

## 10. Observability & Monitoring

- [ ] Structured logs exist for the changed flow; stdout stays reserved for machine-readable output.
- [ ] Errors carry the `[ERROR] Component Action - Reason - Suggestion` format.
- [ ] Correlation/session identifiers are present in diagnostics.
- [ ] Health/status information is available where the subsystem runs unattended.

---

## Audit Report

```markdown
## System Audit Report — Cycle N — <task>

### Executive Summary
- Overall Risk: LOW | MEDIUM | HIGH | CRITICAL
- Critical Issues: 0
- High Issues: 0
- Medium Issues: 0
- Low Issues: 0
- Estimated Fix Time: 0 days

### Detailed Findings
#### 🔥 [SEVERITY] Issue title
- **Location**: module/function
- **Exploit**: how it is triggered
- **Impact**: data loss | security | availability
- **Root Cause**: technical explanation
- **Fix**: code or configuration change
- **Test Case**: concrete test (file + assertion)
- **Priority**: P0 | P1 | P2

### Dimension Summary
1. Business Logic Integrity — PASS / N/A (reason)
2. End-to-End Flow — PASS
3. Concurrency — PASS / N/A (reason)
4. Database — N/A (no database)
5. Cache — N/A (no distributed cache)
6. Idempotency — PASS
7. Failure Scenarios — PASS
8. Security (STRIDE) — PASS
9. Scalability — PASS
10. Observability — PASS

### Compliance Check
- [x] GDPR: partial — see docs/COMPLIANCE.md
- [x] PCI-DSS: N/A
- [x] SOX: N/A
- [x] COPPA: N/A
- [x] HIPAA: N/A

### Observability Gaps
- Missing logs: …
- Missing metrics: …
- Missing alerts: …

### Recommendations (prioritized)
1. [P0] …
2. [P1] …
3. [P2] …

### Sign-off
- [ ] Security Team
- [ ] SRE Team
- [ ] Tech Lead
```

## Fix Priority Matrix (GOAL.md §11.4)

| Severity | Ease | Priority |
|---|---|---|
| Critical | Easy | P0 — immediate |
| Critical | Hard | P0 — planned |
| High | Easy | P1 — this sprint |
| High | Hard | P1 — next sprint |
| Medium | — | P2 — backlog |
| Low | — | P3 — optional |

## Related documents

- `docs/EVOLUTION.md` — roadmap and trajectory
- `docs/AGENT_METRICS.md` — per-cycle audit records
- `docs/COMPLIANCE.md` — compliance matrix
- `docs/SIGN_OFF_CHECKLIST.md` — release approvals
- `docs/EDGE_CASES.md` — edge-case catalogue
