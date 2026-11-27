# Compliance Matrix — jf-pi-sdk

**Project:** `jf-pi-sdk` v0.0.12 (TypeScript SDK and CLI for AI coding agents)
**Profile:** MEDIUM size · HIGH risk · CLOUD deployment · SOLO team (see `docs/PROJECT_PROFILE.md`)
**Owner:** Maintainer (single accountable owner)
**Scope:** This matrix covers the SDK/CLI distributed through npm: provider adapters, extension runtime, session/skill tooling, capability plugins, and the local configuration/secret handling they perform.
**Out of scope:** Provider-side storage and processing of prompts, which happens outside this repository in third-party model APIs.

---

## Applicability Summary

| Standard | Applicability | Status | Rationale |
|-----------|---------------|--------|-----------|
| GDPR | **Applicable (partial)** | ⚠️ Compliant with documented gaps | The SDK transmits user prompts, code context and provider credentials to third-party model APIs. It performs no profiling, no automated decision making and no persistent PII store, but it cannot control the processor selected by the user. |
| HIPAA | **Not applicable** | ✅ N/A | The SDK has no PHI workflow, no covered-entity tenancy model and no clinical record storage. If a user feeds PHI into prompts, the governing obligations fall on that user's downstream provider agreement. |
| PCI DSS | **Not applicable** | ✅ N/A | No cardholder data, PAN, CVV or payment processing is handled or persisted. |
| SOX | **Not applicable** | ✅ N/A | The SDK produces no financial reporting, no ledger and no audit trail subject to SOX ITGC controls. |
| COPPA | **Not applicable** | ✅ N/A | The SDK is a developer tool with no child-directed audience, no persistent user accounts and no behavioural tracking. |

> Re-evaluate this matrix if the project gains a hosted service, user accounts, telemetry storage or payment features.

---

## GDPR — Controls

| # | Control | Status | Evidence |
|---|---------|--------|----------|
| G1 | Data minimisation: prompts are forwarded only to the provider explicitly selected by the user; the SDK stores no prompt history by default. | ✅ Implemented | `src/extensions/providers/`, session storage is opt-in and local (`src/tools/session/`) |
| G2 | No PII in logs: runtime logs avoid prompt/response bodies and credential values. | ✅ Implemented | `src/logger.ts`, `src/extensions/utils/logger.ts` |
| G3 | Credentials never persisted in source: provider keys are read from environment variables or user configuration. | ✅ Implemented | `src/extensions/providers/registry.ts`, secret scan gate (`npm run secret-scan`) |
| G4 | Secrets are never written to the session store or emitted to stdout. | ✅ Implemented | `src/tools/security/secret-scan.ts`, `src/tools/session/registry.ts` |
| G5 | Transport security: all outbound provider traffic uses TLS through the provider SDK. | ✅ Implemented | Provider adapters use `https://` base URLs only |
| G6 | Right to erasure: removing the local configuration directory removes all locally persisted data. | ✅ Implemented | `.jf` configuration directory, `jf` session deletion operations |
| G7 | Processor agreement: the SDK surfaces the provider endpoint for every request path so the user can verify the destination. | ⚠️ Gap | Provider base URLs are configurable; no allowlist of approved processors is enforced |
| G8 | Data subject requests: no central store exists, therefore no DSAR workflow is required for SDK-held data. | ✅ Implemented | Architecture contains no server-side database |

**GDPR remediation plan**

1. *(P2)* Document the default provider list and the exact fields transmitted per provider in `docs/`.
2. *(P2)* Add an optional endpoint allowlist so enterprise users can restrict outbound destinations.

---

## HIPAA — Controls

| # | Control | Status | Evidence |
|---|---------|--------|----------|
| H1 | No PHI-specific storage, database or export path exists in the codebase. | ✅ N/A | No database dependency in `package.json` |
| H2 | No identifiers are logged by the runtime logger. | ✅ Implemented | `src/logger.ts` |
| H3 | Health-domain workflows are not implemented, so no PHI-specific test corpus exists. | ✅ N/A | Source tree contains no health data model |

**HIPAA remediation plan:** none required. If a healthcare integration is added, this matrix must be rewritten before release and a BAA assessment performed for each downstream processor.

---

## PCI DSS — Controls

| # | Control | Status | Evidence |
|---|---------|--------|----------|
| P1 | No cardholder data is accepted, stored, processed or transmitted by the SDK. | ✅ N/A | No payment-related code path |
| P2 | No CVV is ever requested or retained. | ✅ N/A | No payment form integration |
| P3 | Payment-provider integrations are out of scope; provider API keys are the only sensitive credentials. | ✅ Implemented | `src/extensions/providers/registry.ts` |

**PCI DSS remediation plan:** none required. Any future payment integration re-opens this matrix.

---

## SOX — Controls

| # | Control | Status | Evidence |
|---|---------|--------|----------|
| S1 | The SDK does not produce financial statements or system-generated accounting records. | ✅ N/A | No reporting module |
| S2 | Change control relies on the Git history and protected `main` branch plus feature branches. | ⚠️ Gap | Branch policy exists, but branch protection is enforced outside this repository (hosting configuration) |
| S3 | Dependency integrity is verifiable through the committed lockfile and the audit gate. | ✅ Implemented | `package-lock.json`, `npm audit` gate (Makefile `security-scan`) |

**SOX remediation plan**

1. *(P3)* Document the hosting-side branch protection evidence so change-control claims are auditable.

---

## COPPA — Controls

| # | Control | Status | Evidence |
|---|---------|--------|----------|
| C1 | No child-directed features, no behavioural advertising and no persistent user profiles. | ✅ N/A | Developer-tool scope only |
| C2 | No third-party analytics or tracking SDKs are bundled. | ✅ Implemented | `package.json` runtime dependencies contain no analytics vendor |
| C3 | No accounts or personal data are collected by the SDK itself. | ✅ N/A | Local-only configuration |

**COPPA remediation plan:** none required.

---

## Cross-Cutting Controls

- [x] Dependency vulnerability scanning is enforced by `make security-scan` (`npm audit --audit-level=high`), currently reporting **0 vulnerabilities**.
- [x] Hardcoded-secret detection is enforced by `make secrets-scan` (`npm run secret-scan`) with redacted findings output.
- [x] Supply-chain reproducibility is enforced by the committed `package-lock.json` and `npm ci`.
- [x] Coverage of all four metrics is enforced at ≥80% (`vitest.config.ts` thresholds and Makefile `coverage-gate`).
- [x] Error messages avoid leaking internal stack traces to end users; details are logged with correlation identifiers.
- [ ] Structured audit logging for every state-changing local operation (planned — tracked in `docs/TODO.md`).
- [ ] Formal threat model (STRIDE) archived per release (planned — tracked in `docs/TODO.md`).

---

## Evidence Index

| Evidence | Location |
|----------|----------|
| Compliance gate implementation | `src/tools/security/compliance-check.ts` |
| Secret scanning implementation | `src/tools/security/secret-scan.ts` |
| Gate wiring | `Makefile` (`quality`, `all-gates`) |
| Coverage enforcement | `vitest.config.ts`, Makefile `coverage-gate` |
| Architecture and provider trust boundary | `src/extensions/providers/registry.ts`, `docs/PROJECT_PROFILE.md` |
| Security audit report | `docs/SECURITY_AUDIT_20260713.md` |

---

## Next Audit

**Next Audit:** 2027-05-27 (or immediately upon adding a hosted service, telemetry, user accounts, or payment handling).

**Audit owner:** Maintainer.
**Trigger conditions:** new runtime dependency, new provider integration, change to the local persistence format, or any change to the applicability table above.
