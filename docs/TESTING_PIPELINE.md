# Testing Pipeline — 27 Production Gates

**Project:** `jf-pi-sdk` v0.0.12
**Authority:** `GOAL.md` §10.3 · **Execution:** `Makefile`
**Profile:** MEDIUM size · HIGH risk · CLOUD deployment · SOLO team (`docs/PROJECT_PROFILE.md`)

The pipeline is split into tiers. `make quality-gates` runs the code-quality tier (Gates 1–8); `make all-gates` runs all 27 gates including the currently stubbed ones. `make quality` is the recommended local entrypoint because it adds the security and compliance gates to the code-quality tier.

---

## Entry points

| Command | Scope | Typical duration |
|---------|-------|------------------|
| `make quality` | Gates 1–8 + 13 (Security) + 14 (Secrets) + 15 (Compliance) | ~3–6 min (build + full test suite) |
| `make quality-gates` | Gates 1–8 only | ~3–6 min |
| `make all-gates` | All 27 gates | ~4–7 min |
| `make quick` | Gates 1–7 without coverage report | ~2–4 min |
| `make help` | Lists every target | instant |

Every gate fails fast: the first failing gate aborts the run with a non-zero exit code.

---

## Tier 1 — Source & Build (Gates 1–8)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 1 | Source Hygiene | `source-hygiene` | Fails on `debugger` statements; reports `console.log`/`console.debug` calls and TODO/FIXME markers as visible warnings. Secret detection is delegated to Gate 14. | ✅ Active |
| 2 | Dependency Freeze | `dependency-check` | Verifies `package-lock.json` exists and warns when it is not staged for commit. | ✅ Active |
| 3 | Clean Build | `clean-build` | `npm run build` — regenerates provider models, compiles with `tsc`, copies runtime assets (`.md`, `.json`, and `.js` files without a `.ts` sibling). | ✅ Active |
| 4 | Artifact Verification | `artifact-verify` | Asserts `dist/main.js` and `dist/cli.js` exist and that no TypeScript source is shipped inside `dist/`. | ✅ Active |
| 5 | Static Analysis | `static-analysis` | `npm run lint` (ESLint, type-aware ruleset) plus `npm run quality-budget`, a ratchet that fails when the number of functions above 20 lines (155) or complexity 10 (33) grows. | ✅ Active |
| 6 | Type/Schema Verification | `typecheck` | `npm run typecheck` (`tsc --noEmit`, strict mode). | ✅ Active |
| 7 | Unit Test | `unit-tests` | `npm test` — Vitest, 142 files / 1414 tests at Cycle 147. | ✅ Active |
| 8 | Coverage Gate | `coverage-gate` | Reads `coverage/coverage-summary.json` and requires statements, branches, functions and lines **all ≥ 80%**. `vitest.config.ts` enforces the same thresholds. | ✅ Active |

## Tier 2 — Integration & Contract (Gates 9–10)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 9 | Integration Test | `integration-tests` | `src/tools/release/cli-smoke.ts --suite=integration` runs the built CLI against the real session store and asserts exit code and output shape. | ✅ Active |
| 10 | Contract Test | `contract-tests` | `src/tools/release/cli-smoke.ts --suite=contract` asserts the documented CLI contract: `--help`, `--version` and the rejection of unknown options, including stdout/stderr separation. | ✅ Active |

## Tier 3 — Data & Migration (Gates 11–12)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 11 | Data Migration Validation | `migration-validation` | Not applicable — the SDK ships no database schema. Explicitly justified and dated (reviewed 2026-11-27, revisit 2027-05-27). | ➖ N/A (dated) |
| 12 | Seed Data Integrity | `seed-data` | Not applicable — no seed data; provider models are generated from the models.dev API. Explicitly justified and dated (reviewed 2026-11-27, revisit 2027-05-27). | ➖ N/A (dated) |

## Tier 4 — Security & Compliance (Gates 13–16)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 13 | Security Scan | `security-scan` | `npm audit --audit-level=high`. Current result: **0 vulnerabilities**. | ✅ Active |
| 14 | Secrets Scan | `secrets-scan` | `npm run secret-scan` → `src/tools/security/secret-scan.ts`. Detects cloud-provider keys, private key blocks, JWTs and hardcoded credentials; findings are redacted; `jf-allow-secret` marks intentional fixtures. | ✅ Active |
| 15 | Compliance Check | `compliance-check` | `npm run compliance-check` → `src/tools/security/compliance-check.ts`. Requires `docs/COMPLIANCE.md` with GDPR, HIPAA, PCI DSS, SOX, COPPA entries, at least one checked control `[x]` and a `Next Audit` date. | ✅ Active |
| 16 | License Scan | `license-scan` | `npm run license-check` → `src/tools/release/license-check.ts`. Reads the license of every direct dependency and fails on copyleft, source-available, missing or unrecognized licenses. Current result: **26 dependencies, all permissive**. | ✅ Active |

## Tier 5 — Performance (Gates 17–20)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 17 | Performance Sanity | `performance-sanity` | `src/tools/release/cli-smoke.ts --suite=performance` enforces a 1000 ms startup budget for a non-interactive CLI invocation (measured baseline ~0.06 s since Cycle 166: `--help` and `--version` no longer load the Pi SDK; the agent mode still does, which costs ~2 s). | ✅ Active |
| 18 | Load/Stress Test | `load-stress` | `src/tools/release/stress-check.ts` performs 500 concurrent registrations/updates/reads against the shared session registry and fails on lost updates, duplicated ids or a budget overrun. | ✅ Active |
| 19 | Endurance Test | `endurance` | A multi-hour soak needs a long-lived process; jf is a short-lived CLI/SDK. Explicitly justified and dated (reviewed 2026-11-27, revisit with the long-running agent daemon, target 2027-05-27). | ➖ N/A (dated) |
| 20 | Spike Test | `spike-test` | Memory spikes require a sustained process; Gate 18 covers the bounded path. Explicitly justified and dated (reviewed 2026-11-27, revisit 2027-05-27). | ➖ N/A (dated) |

## Tier 6 — Failure & Resilience (Gates 21–23)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 21 | Failure Mode / Chaos Test | `chaos-test` | `src/tools/release/chaos-check.ts` injects five faults into the built CLI (unknown session id, missing argument, unconfirmed delete, unknown option, corrupted session file) and asserts stable exit codes, clean stdout and stack-trace-free stderr. | ✅ Active |
| 22 | Circuit Breaker Validation | `circuit-breaker` | jf makes no outbound service calls of its own; provider retries are owned by the Pi SDK. Explicitly justified and dated (reviewed 2026-11-27, revisit when the first external HTTP client is added, target 2027-05-27). | ➖ N/A (dated) |
| 23 | Retry & Backoff Test | `retry-backoff` | jf implements no retry loop; provider retries are owned by the Pi SDK. Explicitly justified and dated (reviewed 2026-11-27, revisit when the first outbound request is added, target 2027-05-27). | ➖ N/A (dated) |

## Tier 7 — Observability & Configuration (Gates 24–25)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 24 | Observability Validation | `observability` | `npm run observability-check` → `src/tools/release/observability-check.ts`. Requires a stderr channel in both loggers and fails on direct `console.log`/`console.debug` in production sources. | ✅ Active |
| 25 | Config Validation | `config-validation` | `npm run config-check` → `src/tools/release/config-check.ts`. Validates the manifest (name, semver, publish allowlist, bin targets, required scripts), TypeScript strict mode, coverage thresholds ≥80% and the presence of the gate entrypoints. | ✅ Active |

## Tier 8 — Release (Gates 26–27)

| # | Gate | Target | Implementation | Status |
|---|------|--------|----------------|--------|
| 26 | Packaging | `packaging` | `npm pack --dry-run` plus `npm run package-audit` → `src/tools/release/package-audit.ts`, which rejects forbidden paths (sources, tests, fixtures, dev configuration) and enforces a 700-file ceiling. Current result: **369 entries / 276 KB**. | ✅ Active |
| 27 | Sign-off | `sign-off` | `npm run sign-off-check` validates that `docs/SIGN_OFF_CHECKLIST.md` exists and contains every required approval section (Tech Lead, Security Team, SRE, Product Owner, QA), then reports which approvals are still pending. | ✅ Active |

---

## Coverage enforcement

| Metric | Threshold | Measured (Cycle 149) |
|--------|-----------|----------------------|
| Statements | ≥ 80% | 92.40% |
| Branches | ≥ 80% | 84.83% |
| Functions | ≥ 80% | 92.40% |
| Lines | ≥ 80% | 93.43% |

The branch threshold was raised from 60% to the GOAL-required 80% in Cycle 144; `vitest.config.ts` and the Makefile gate now agree.

## Known limitations

1. **Build side effect:** Gate 3 regenerates `src/extensions/providers/models/custom-models.generated.ts` from the models.dev API. Run `git diff` after a build and restore the file if the upstream catalogue churn is unrelated to the change under review.
2. **Stub gates:** Gates 9, 10, 16–25 currently only print reminders. They are reported as stubs in this document so the pipeline never overstates its coverage.
3. **Secret scanner scope:** the scanner skips `node_modules`, `dist`, `coverage`, `__tests__` directories, `evo-test-*` fixtures, `package-lock.json`, binary files and files larger than 1 MB.

## Evidence

- Gate implementation: `Makefile`
- Gate regression tests: `src/tests/quality-gates.test.ts`
- Secret scanner: `src/tools/security/secret-scan.ts`
- Compliance checker: `src/tools/security/compliance-check.ts`
- Compliance matrix: `docs/COMPLIANCE.md`
- Coverage thresholds: `vitest.config.ts`
