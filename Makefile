# Makefile for JF - Pi Coding Agent
# Implements GOAL.md Testing Pipeline (27 Gates)
# Usage: make quality-gates (runs all applicable gates)

.PHONY: help quality quality-gates all-gates quick \
	source-hygiene dependency-check clean-build artifact-verify static-analysis \
	typecheck unit-tests coverage-gate integration-tests contract-tests \
	migration-validation seed-data security-scan secrets-scan compliance-check \
	license-scan performance-sanity load-stress endurance spike-test \
	chaos-test circuit-breaker retry-backoff observability config-validation \
	packaging sign-off

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# ========================================
# TIER 1: SOURCE & BUILD GATES
# ========================================

quality-gates: source-hygiene dependency-check clean-build artifact-verify static-analysis typecheck unit-tests coverage-gate ## Run sequential quality gates (Tier 1-8). Exits on first failure.

source-hygiene: ## Gate 1: Scan for debug code and hardcoded secrets
	@echo "=== Gate 1: Source Hygiene ==="
	@! grep -rEn '^[[:space:]]*debugger[[:space:]]*;?[[:space:]]*$$' src/ 2>/dev/null || (echo "❌ debugger statement found in source"; exit 1)
	@! grep -rEn 'console\.(log|debug|info|warn|error)\(' src/ --include='*.ts' 2>/dev/null | grep -v '\.test\.ts' | grep -v '__tests__/' | grep -q . || (echo "❌ console.* found in production sources (use src/logger.ts or src/extensions/utils/logger.ts)"; exit 1)
	@COUNT=$$(grep -rE 'TODO|FIXME|XXX|HACK' src/ --include='*.ts' 2>/dev/null | grep -v '\.test\.ts' | grep -v '__tests__/' | wc -l); if [ "$$COUNT" -gt 0 ]; then echo "⚠️  $$COUNT TODO/FIXME/XXX/HACK marker(s) in source"; fi
	@echo "✓ Source hygiene OK (secret detection runs in Gate 14)"
	@true

dependency-check: ## Gate 2: Verify package-lock.json is present and consistent
	@echo "=== Gate 2: Dependency Freeze ==="
	@test -f package-lock.json || (echo "❌ package-lock.json missing"; exit 1)
	@if git diff --quiet -- package-lock.json; then echo "✓ Dependency freeze OK (lockfile unchanged)"; elif git diff --cached --quiet -- package-lock.json; then echo "❌ package-lock.json changed but not staged"; exit 1; else echo "✓ Dependency freeze OK (lockfile staged)"; fi

clean-build: ## Gate 3: Production build succeeds
	@echo "=== Gate 3: Clean Build ==="
	@npm run build
	@echo "✓ Build succeeded"

artifact-verify: ## Gate 4: Verify build artifacts (dist/)
	@echo "=== Gate 4: Artifact Verification ==="
	@test -d dist || (echo "❌ dist/ directory missing"; exit 1)
	@test -f dist/main.js || (echo "❌ dist/main.js missing"; exit 1)
	@test -f dist/cli.js || (echo "❌ dist/cli.js missing"; exit 1)
	@! find dist -name '*.ts' ! -name '*.d.ts' -print -quit | grep -q . || (echo "❌ TypeScript sources shipped in dist/"; exit 1)
	@echo "✓ Artifacts verified"

static-analysis: ## Gate 5: ESLint passes (0 errors) and the quality budget is respected
	@echo "=== Gate 5: Static Analysis ==="
	@npm run lint
	@npm run quality-budget
	@echo "✓ Lint and quality budget passed"

typecheck: ## Gate 6: TypeScript strict mode passes
	@echo "=== Gate 6: Type/Schema Verification ==="
	@npm run typecheck
	@echo "✓ Type checking passed"

unit-tests: ## Gate 7: All unit tests pass
	@echo "=== Gate 7: Unit Tests ==="
	@npm test
	@echo "✓ All unit tests passed"

coverage-gate: ## Gate 8: Coverage >= 80% (statements, branches, functions, lines)
	@echo "=== Gate 8: Coverage Gate ==="
	@npm run test:coverage
	@node -e "const fs=require('fs');const path='coverage/coverage-summary.json';if(!fs.existsSync(path)){console.error('❌ Coverage summary not found');process.exit(1)};const cov=JSON.parse(fs.readFileSync(path,'utf8')).total;const s=cov.statements.pct,b=cov.branches.pct,f=cov.functions.pct,l=cov.lines.pct;const ok=s>=80&&b>=80&&f>=80&&l>=80;if(!ok){console.error('❌ Coverage below threshold:',{statements:s,branches:b,functions:f,lines:l});process.exit(1)};console.log('✓ Coverage OK:',{statements:s+'%',branches:b+'%',functions:f+'%',lines:l+'%'});"

# ========================================
# TIER 2: INTEGRATION & CONTRACT
# ========================================

integration-tests: ## Gate 9: Integration tests against the built CLI
	@echo "=== Gate 9: Integration Tests ==="
	@npx tsx src/tools/release/cli-smoke.ts --suite=integration
	@echo "✓ Integration tests passed"

contract-tests: ## Gate 10: CLI contract tests (exit codes, channels, output shape)
	@echo "=== Gate 10: Contract Tests ==="
	@npx tsx src/tools/release/cli-smoke.ts --suite=contract
	@echo "✓ Contract tests passed"

# ========================================
# TIER 3: DATA & MIGRATION
# ========================================

# Not applicable for jf (no database migrations); placeholder
migration-validation: ## Gate 11: Data migration validation (N/A – reviewed 2026-11-27)
	@echo "=== Gate 11: Data Migration Validation ==="
	@echo "⚠️ N/A (reviewed 2026-11-27): jf-pi-sdk stores no data in a database; there is no schema to migrate."
	@echo "   Revisit when a persisted store is introduced (target: 2027-05-27)."
	@true

seed-data: ## Gate 12: Seed data integrity (N/A – reviewed 2026-11-27)
	@echo "=== Gate 12: Seed Data Integrity ==="
	@echo "⚠️ N/A (reviewed 2026-11-27): the package ships no seed data; provider models are generated from the models.dev API."
	@echo "   Revisit when fixtures become part of the published artifact (target: 2027-05-27)."
	@true

# ========================================
# TIER 4: SECURITY & COMPLIANCE
# ========================================

security-scan: ## Gate 13: npm audit (HIGH+ severity)
	@echo "=== Gate 13: Security Scan ==="
	@npm audit --audit-level=high || (echo "❌ HIGH+ vulnerabilities found"; exit 1)
	@echo "✓ Security scan passed"

secrets-scan: ## Gate 14: Scan repository files for hardcoded secrets
	@echo "=== Gate 14: Secrets Scan ==="
	@npm run secret-scan
	@echo "✓ Secrets scan passed"

compliance-check: ## Gate 15: Compliance matrix completeness
	@echo "=== Gate 15: Compliance Check ==="
	@npm run compliance-check
	@echo "✓ Compliance documentation present"

license-scan: ## Gate 16: Dependency license scan (permissive licenses only)
	@echo "=== Gate 16: Dependency License Scan ==="
	@npm run license-check

# ========================================
# TIER 5: PERFORMANCE
# ========================================

performance-sanity: ## Gate 17: Startup performance budget
	@echo "=== Gate 17: Performance Sanity ==="
	@npx tsx src/tools/release/cli-smoke.ts --suite=performance
	@echo "✓ Performance sanity passed"

load-stress: ## Gate 18: Load stress test (concurrent shared-state operations)
	@echo "=== Gate 18: Load Stress Test ==="
	@npx tsx src/tools/release/stress-check.ts
	@echo "✓ Load stress test passed"

endurance: ## Gate 19: Endurance test (N/A in the local pipeline – reviewed 2026-11-27)
	@echo "=== Gate 19: Endurance Test ==="
	@echo "⚠️ N/A (reviewed 2026-11-27): a multi-hour soak needs a long-lived process; jf is a short-lived CLI/SDK."
	@echo "   Revisit with the long-running agent daemon (target: 2027-05-27)."
	@true

spike-test: ## Gate 20: Memory spike test (N/A in the local pipeline – reviewed 2026-11-27)
	@echo "=== Gate 20: Spike Test ==="
	@echo "⚠️ N/A (reviewed 2026-11-27): memory spikes require a sustained process; Gate 18 covers the bounded path."
	@echo "   Revisit with the long-running agent daemon (target: 2027-05-27)."
	@true

# ========================================
# TIER 6: FAILURE & RESILIENCE
# ========================================

chaos-test: ## Gate 21: Chaos engineering (fault injection on the CLI)
	@echo "=== Gate 21: Failure Mode Testing ==="
	@npx tsx src/tools/release/chaos-check.ts
	@echo "✓ Chaos test passed"

circuit-breaker: ## Gate 22: Circuit breaker validation (N/A – reviewed 2026-11-27)
	@echo "=== Gate 22: Circuit Breaker Validation ==="
	@echo "⚠️ N/A (reviewed 2026-11-27): jf makes no outbound service calls of its own; provider retries are owned by the Pi SDK."
	@echo "   Revisit when the first external HTTP client is added (target: 2027-05-27)."
	@true

retry-backoff: ## Gate 23: Retry & backoff (N/A – reviewed 2026-11-27)
	@echo "=== Gate 23: Retry & Backoff ==="
	@echo "⚠️ N/A (reviewed 2026-11-27): jf implements no retry loop; provider retries are owned by the Pi SDK."
	@echo "   Revisit when the first outbound request is added (target: 2027-05-27)."
	@true

# ========================================
# TIER 7: OBSERVABILITY & OPS
# ========================================

observability: ## Gate 24: Observability validation (logger channels and stdout hygiene)
	@echo "=== Gate 24: Observability Validation ==="
	@npm run observability-check

config-validation: ## Gate 25: Configuration validation (manifest, tsconfig, coverage thresholds, gates)
	@echo "=== Gate 25: Config Validation ==="
	@npm run config-check

packaging: ## Gate 26: Packaging verification (npm pack + content audit)
	@echo "=== Gate 26: Packaging ==="
	@npm pack --dry-run >/dev/null 2>&1 || (echo "❌ npm pack dry-run failed"; exit 1)
	@npm run package-audit
	@echo "✓ Packaging OK"

# ========================================
# TIER 8: RELEASE
# ========================================

sign-off: ## Gate 27: Sign-off checklist validation (manual approvals are reported, not automated)
	@echo "=== Gate 27: Sign-off (MANUAL) ==="
	@npm run sign-off-check
	@echo "Obtain manual sign-offs from: Tech Lead, Security Team, SRE, Product Owner, QA."
	@echo "See docs/SIGN_OFF_CHECKLIST.md."

# ========================================
# CONVENIENCE TARGETS
# ========================================

all-gates: quality-gates integration-tests contract-tests migration-validation \
	seed-data security-scan secrets-scan compliance-check license-scan \
	performance-sanity load-stress endurance spike-test \
	chaos-test circuit-breaker retry-backoff \
	observability config-validation packaging sign-off ## Run all 27 gates (includes stubs)

quick: source-hygiene dependency-check clean-build static-analysis typecheck unit-tests coverage-gate ## Quick gates for local development

# Local quality entrypoint: code gates plus security and compliance gates
quality: quality-gates security-scan secrets-scan compliance-check
