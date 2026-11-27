# GOAL Reference — Index

> Navigation index for the GOAL.md v2.0 framework and the documents that implement it in this repository.
> `GOAL.md` (1155 lines) is the authoritative specification; `AUTO-CONTINUE.md` (v2.2 Compact) is the quick reference. This file maps every section to its implementation.

## 1. Governing documents

| Document | Purpose | Authority |
|---|---|---|
| `GOAL.md` | Full specification: mission, quality framework, production standards, testing pipeline, audit framework, documentation templates | **Prevails on conflict** |
| `AUTO-CONTINUE.md` | Compact workflow: session start, continuous loop, evolution files, commit rule | Workflow quick reference |
| `AGENTS.md` | Project-level quality gate checklist for every generated change | Per-change gate |

## 2. Section → implementation map

| GOAL.md section | Topic | Implementation in this repo |
|---|---|---|
| §1–2 | Mission, autonomous requirements, continuous loop | `AUTO-CONTINUE.md`, this agent loop, `docs/TODO.md` |
| §3.1 | Quality metrics (≥90 points, coverage ≥80%) | `Makefile` gates 1–8, `vitest.config.ts` thresholds (80/80/80/80) |
| §3.2 | 12 anti-patterns | `eslint.config.js`, source-hygiene gate, code-review checklists in `docs/AGENT_PROFILE.md` |
| §3.3 | Devil's advocate checklist | `docs/SYSTEM_AUDIT_TEMPLATE.md` (scalability, security, failure modes) |
| §4.1 | Security (STRIDE + DREAD) | `src/tools/security/secret-scan.ts`, `src/tools/security/compliance-check.ts`, Gate 13/14 |
| §4.2 | Performance (p50/p99) | `docs/AGENT_METRICS.md` performance entries, `src/tools/release/` benchmarks pending (Gate 17 stub) |
| §4.3 | Observability | `src/extensions/utils/logger.ts` (stdout/stderr channels), `docs/AGENT_PROFILE.md` |
| §4.4 | Resilience | `src/tools/session/concurrency.ts` (mutex), bounded I/O in analysis capabilities |
| §4.5 | Error message format | `src/tools/security/*`, CLI error paths in `src/cli/run.ts` |
| §4.6 | Concurrency analysis | `docs/EDGE_CASES.md` §9, `src/tools/session/concurrency.ts` |
| §4.7 | Verification & collaboration | `Makefile` (`make quality`), conventional commits, `docs/AGENT_METRICS.md` |
| §4.8 | API deprecation | SemVer policy in `docs/SIGN_OFF_CHECKLIST.md` §3 |
| §5–10 | Production standards and pipeline design | `docs/TESTING_PIPELINE.md` (27 gates), `Makefile` |
| §11 | System audit framework (10 dimensions, mandatory test cases, report template) | `docs/SYSTEM_AUDIT_TEMPLATE.md`; per-cycle audits in `docs/AGENT_METRICS.md` |
| §12 | Edge-case catalogue | `docs/EDGE_CASES.md` |
| §13 | Compliance matrix | `docs/COMPLIANCE.md`, Gate 15 |
| §14 | Documentation templates | `docs/AGENT_METRICS.md`, `docs/AGENT_PROFILE.md`, `docs/EVOLUTION.md`, `docs/TODO.md` |
| §15 | Sign-off / release approval | `docs/SIGN_OFF_CHECKLIST.md`, Gate 27 |

## 3. Evolution documents (updated every cycle)

| Document | Content | Updated by |
|---|---|---|
| `docs/AGENT_METRICS.md` | Per-cycle metrics: duration, test/coverage deltas, verification evidence, 10-dimension audit | Every completed cycle |
| `docs/AGENT_PROFILE.md` | Weaknesses, fragile modules, error-prone stacks, rules for future changes | Every completed cycle |
| `docs/EVOLUTION.md` | 3–6 month roadmap, trajectory changes, anticipated debt | Every completed cycle |
| `docs/TODO.md` | Completed improvements and prioritised next actions | Every completed cycle |
| `docs/PROJECT_PROFILE.md` | Auto-detected profile (size, risk, deployment, team) | Auto-generated at session start |

## 4. Required supplements (GOAL.md v2.0)

| Document | Status | Purpose |
|---|---|---|
| `docs/COMPLIANCE.md` | ✅ | GDPR / HIPAA / PCI DSS / SOX / COPPA matrix with evidence and next audit date |
| `docs/SYSTEM_AUDIT_TEMPLATE.md` | ✅ | Mandatory 10-dimension audit template and report format |
| `docs/TESTING_PIPELINE.md` | ✅ | The 27 production gates, their implementation and status |
| `docs/EDGE_CASES.md` | ✅ | Domain-specific edge-case catalogue with test references |
| `docs/SIGN_OFF_CHECKLIST.md` | ✅ | Release gate 27 stakeholder approvals and evidence table |
| `docs/GOAL_REFERENCE.md` | ✅ | This index |
| `docs/PROJECT_PROFILE.md` | ✅ | Auto-detection spec and current profile |

## 5. Commands

| Command | Purpose |
|---|---|
| `make help` | List all gate targets |
| `make quality` | Quality gates 1–8 plus security, secrets and compliance gates |
| `make quality-gates` | Gates 1–8 only |
| `make all-gates` | All 27 gates (including documented stubs) |
| `make quick` | Fast local loop without coverage |
| `npm test` | Unit test suite (Vitest) |
| `npm run test:coverage` | Tests with coverage report |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript strict checks |
| `npm run build` | Production build (regenerates `custom-models.generated.ts`) |
| `npm run secret-scan` | Hardcoded-secret scanner (Gate 14) |
| `npm run compliance-check` | Compliance matrix validator (Gate 15) |
| `npm run package-audit` | Published tarball content audit (Gate 26) |
| `npm run sign-off-check` | Sign-off checklist completeness check (Gate 27) |

## 6. Loop contract (summary)

```
Analyze → Clarify → Plan → Test(fail) → Implement → Refactor → Optimize → Audit → Verify
```

1. Every cycle starts by reading `docs/PROJECT_PROFILE.md` and selecting the highest-impact open item from `docs/TODO.md`.
2. Every cycle updates `docs/AGENT_METRICS.md`, `docs/AGENT_PROFILE.md`, `docs/EVOLUTION.md` and `docs/TODO.md`.
3. Every cycle ends with `git add -A` and `git commit -m "chore: evolution round - <description>"`.
4. A cycle is only complete after the 10-dimension audit shows no unresolved critical finding.
