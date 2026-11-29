# 📋 CURRENT FOCUS (2026-07-15)

**Priority 1: Function Length Compliance - Team Manager Refactor**
- ✅ Batch 1: Extracted `AgentWorkspace` and `AgentMessageBus` classes (SRP foundation)
- ✅ Batch 2: Extracted `createRuntimeForRole` and `runAgentLoop` into small helpers; fixed registerRuntime duplication.
- ✅ Batch 3: Extracted `handleAgentEvent` into `getEventText` helper; `AgentTeam` now 100% compliant.
- ✅ Batch 4: Finalized `runAgentLoop` extraction (completes AgentTeam compliance).
- ✅ Batch 5: Extracted `initializeLoadPromise` from `loadAll` in plugin-loader (reduced from 21 → 9 lines).
- ✅ Batch 6: Extracted `createLoadedPlugin` from `finalizePlugin` and `computeCapabilityMetadata` from `createCapability` in plugin-loader.
- ✅ Batch 7: Compressed remaining methods and extracted scheduleNewPluginLoad helpers; plugin-loader now 100% compliant.
- ✅ Batch 8: Extracted `executeOrchestration` helper in todos-tool; execute method now ≤20 lines.
- ✅ Batch 9: Extracted `executeOrchestration` helper in bash-actions; execute method now ≤20 lines.
- ✅ Batch 10: Refactored `master-tool.ts`; extracted helpers for `executeMaster` and `renderMasterResult`; all methods ≤20 lines.
- ✅ Batch 11: Refactored `tool-template.ts`; extracted `executeTool` and compressed `generateCommandHelp`; replaced `buildCommandMeta` with constant; all methods ≤20 lines.
- ✅ Batch 12: Refactored `team-tool.ts`; extracted `executeTeamTool` and helpers; all methods ≤20 lines.
- ✅ Batch 13: Refactored `team-ops-tool.ts`; extracted `executeTeamOpsTool` and helpers; all methods ≤20 lines; added `AgentTeam.updateStatus`.
- ✅ Batch 14: Refactored `call_graph.ts`; compressed `processCandidates` to ≤20 lines.
- ✅ Batch 15: Refactored `call_graph.ts`; compressed `resolveCallee`, `collectAllFiles`, `buildEdges` to ≤20 lines; module fully compliant.
- ✅ Batch 16: Refactored `dependency_tree.ts`; compressed `resolveInAllFiles` to ≤20 lines.
- ✅ Batch 17: Refactored session-tool.test.ts; extracted helpers and reduced two largest test blocks (>30 lines) to ≤20.
- ✅ Batch 18: Completed session-tool.test.ts compliance; all 37 tests ≤20 lines.
- ✅ Batch 19: Refactored codebase.test.ts (analyze tests); added runAnalyze helper; fixed 2 long tests.
- ✅ Batch 20: Compressed codebase.test.ts safe_edit tests: atomic success & rollback now ≤20 lines; simple imports test compressed.
- ✅ Batch 21: Refactored session-registry.test.ts; compressed tree structure tests; all 37 tests ≤20 lines.
- ✅ Batch 22: Compressed ast_query.test.ts (3 violations) and analyze_ast.test.ts (1 violation); all tests ≤20 lines.
- ✅ Batch 23: command-registry-help-edge.test.ts (8 violations) fixed.
- ✅ Batch 24: command-registry.test.ts (5 violations) fixed.
- ✅ Batch 25: call_graph.test.ts (4 violations) fixed.
- ✅ Batch 26: complexity.test.ts (3 violations) fixed.
- ✅ Batch 27: dependency_tree.test.ts (3 violations) fixed.
- ✅ Batch 28: stats-command.test.ts (3 violations) fixed.
- ✅ Batch 29: metrics.test.ts (2 violations) fixed.
- ✅ Batch 30: safe-edit-edge-cases.test.ts (2 violations) fixed.
- ✅ Batch 31: safe-edit-edittypes.test.ts (2 violations) fixed.
- ✅ Batch 32: command-cache.test.ts (2 violations) fixed.
- ✅ Batch 33: master_tool-stats.test.ts (2 violations) fixed.
- ✅ Batch 34: team-tool-coverage.test.ts (3 violations) fixed.
- ✅ Batch 35: team-manager-monitor.test.ts (2 violations) fixed.
- ✅ Batch 36: team-manager.gaps.test.ts (2 violations) fixed.
- 🔄 Batch 37 (next): Remaining violations: startCompletionMonitor.coverage (3), team-manager.test (2), team-multi-runtime (2), team-tool (2), bash-actions.coverage (2), and 17 single-violation files.

**Quality Gates:**
- Tests: 1318 passing, coverage maintained above thresholds (statements ~94%, branches ~87%)
- Lint: 0 errors, TypeScript: clean
- All changes backward compatible, non-breaking

---

# 📋 TODO - REFACTOR `src/main.ts` (LEGACY)

**File**: `src/main.ts` (300 lines)
**Ngày phân tích**: 2025-06-19
**Trạng thái**: ❌ NOT PRODUCTION READY (Score: 65/100)
**Target**: 🎯 A- grade (90+) after refactor

---

## 📊 TỔNG QUAN

File entry point chính của Pi SDK application với **nhiều vấn đề nghiêm trọng**:

- ❌ **17 occurrences** of `as any` (type safety violation)
- ❌ **35 lines** duplicated code (DRY violation)
- ❌ **3 functions** complexity >10 (main: 15, createRuntime: 12)
- ❌ **40 lines** dead code (unused function, imports, variables)
- ❌ **Critical error handling gaps** (mode.run() unhandled, 80% async calls)
- ❌ **5 security issues** (path disclosure, extension trust, PII leakage)
- ⚠️ **0 unit tests** visible
- ⚠️ **Debug logs** in production code
- ⚠️ **SOLID violations** (SRP, ISP, DIP)

**Estimated effort**: 16-20 hours full refactor
**Quick wins**: 1-2 hours for immediate improvements

---

## 🎯 QUALITY GATE CHECKLIST

| Metric | Current | Target | Status |
|--------|---------|--------|--------|
| Functions ≤20 lines | 0/3 (0%) | 3/3 (100%) | ❌ |
| Complexity ≤10 | 1/3 (33%) | 3/3 (100%) | ❌ |
| No 5+ duplicates | ❌ 35 lines dup | 0 lines | ❌ |
| Error handling 100% | 20% coverage | 100% | ❌ |
| Input validation 100% | 0% | 100% | ❌ |
| No hardcoded secrets | ✅ 100% | ✅ 100% | ✅ |
| Testable | 10% | 80%+ | ❌ |
| Coverage ≥80% | 0% | 80%+ | ❌ |
| All tests pass | N/A | ✅ | N/A |

---

## 🔴 CRITICAL ISSUES (MUST FIX)

### **C1. Duplicate Extension Loading Code**
- **Severity**: 🔴 CRITICAL
- **Location**: Lines 44-78 (unused function), Lines 173-198 (actual)
- **Issue**: 95% identical code, 35 lines duplicated
- **Impact**: Maintenance nightmare, bug propagation, inconsistency
- **Effort**: 2 hours
- **Fix**: Extract `ExtensionLoader` class, reuse in both places

### **C2. No Error Handling for `mode.run()`**
- **Severity**: 🔴 CRITICAL
- **Location**: Line 259
- **Issue**: `await mode.run()` without try-catch → unhandled rejection crash
- **Impact**: Application crashes on any InteractiveMode error (network, tool error, OOM)
- **Effort**: 30 min
- **Fix**: Wrap with try-catch, graceful shutdown, exit code 1

### **C3. Type Safety Violations (17 `as any` casts)**
- **Severity**: 🔴 CRITICAL
- **Locations**: Lines 50, 53, 57, 61, 65, 69, 73, 77, 174, 178, 182, 186, 190, 194, 198, 226, 233
- **Issue**: Systematic casting to `any` bypasses TypeScript type checking
- **Impact**: Runtime errors, undefined behavior, security vulnerabilities
- **Effort**: 3 hours
- **Fix**: Create declaration augmentation for Pi SDK, remove all `as any`

### **C4. Dead Code Pollution**
- **Severity**: 🔴 CRITICAL
- **Items**:
  - `loadExtensionsForRuntime()` function (lines 37-76) - defined but never called
  - Unused imports: `discoverAndLoadExtensions`, `join`, all `create*Tool` functions
  - `demoModel` variable (lines 250-254) - never used
  - `/* eslint-disable */` comment hiding unused imports
- **Impact**: Bundle bloat, confusion, technical debt
- **Effort**: 1 hour
- **Fix**: Remove all dead code, enable eslint rule

### **C5. God Function - `main()` does too much**
- **Severity**: 🔴 CRITICAL
- **Location**: Lines 149-214 (60 lines, complexity 15)
- **Responsibilities**:
  1. Initialize runtime
  2. Set global state
  3. Load & bind extensions
  4. Launch interactive mode
- **Impact**: Hard to test, maintain, understand
- **Effort**: 2 hours
- **Fix**: Split into 3 functions: `initializeRuntime()`, `loadExtensions()`, `launchInteractiveMode()`

---

## 🟠 HIGH PRIORITY ISSUES

### **H1. Extension API Missing Proper Types**
- **Severity**: 🟠 HIGH
- **Location**: Lines 44-78, 173-198
- **Issue**: `api: any` with `def: any`, `config: any` everywhere
- **Impact**: No type safety for extension developers, runtime errors
- **Effort**: 2 hours
- **Fix**: Define `ExtensionAPI` interface, `ExtensionCommand` type

### **H2. Silent Error Swallowing**
- **Severity**: 🟠 HIGH
- **Location**: Lines 231-238
- **Code**:
  ```typescript
  try {
    if (sess.refreshCommands) sess.refreshCommands();
    if (sess.runtime?.refreshCommands) sess.runtime.refreshCommands();
  } catch (e) {
    // ignore  // ❌ CRITICAL: Silent failure
  }
  ```
- **Impact**: Commands may not refresh, no visibility into failures
- **Effort**: 30 min
- **Fix**: At minimum log error, preferably throw or degrade gracefully

### **H3. Hardcoded Magic Values**
- **Severity**: 🟠 HIGH
- **Values**:
  - `'<jf>'` (lines 210, 214) - sourceInfo.path
  - `'jf-extensions'` (line 217) - extension name
  - `'1.0.0'` (line 218) - version hardcoded
  - `'project'` (lines 210, 214) - scope hardcoded
- **Impact**: Cannot change without modifying code, inflexible
- **Effort**: 1 hour
- **Fix**: Move to constants at top, or derive from extension manifest

### **H4. No Input Validation**
- **Severity**: 🟠 HIGH
- **Locations**: Throughout
- **Missing**:
  - `cwd` validation (path traversal?)
  - `agentDir` validation
  - Extension tool name uniqueness check (line 208)
  - Command name collision with built-ins
- **Impact**: Security vulnerabilities, runtime errors
- **Effort**: 2 hours
- **Fix**: Add validation functions, throw descriptive errors

### **H5. Inconsistent Error Handling**
- **Severity**: 🟠 HIGH
- **Issue**: Some async calls have try-catch (extension loading), others none (services creation, session creation, mode.run)
- **Coverage**: ~20% vs required 100%
- **Impact**: Unpredictable failures, no graceful degradation
- **Effort**: 2 hours
- **Fix**: Wrap all async calls, consistent error policy

---

## 🟡 MEDIUM PRIORITY ISSUES

### **M1. Security - Information Disclosure**
- **Severity**: 🟡 MEDIUM
- **Locations**:
  - Line 242: `console.log(\` Parent session: ${runtime.session.sessionFile}\n\`)` → absolute path
  - Line 229: `console.log('[Debug] Commands:', Array.from(extensionCommands.keys()))` → command enumeration
- **Impact**: PII leakage, directory structure exposure, reconnaissance help for attackers
- **Effort**: 1 hour
- **Fix**: Sanitize paths, remove debug dumps in production

### **M2. Extension Trust Boundary Missing**
- **Severity**: 🟡 MEDIUM
- **Location**: Line 200 - `await extensionsAggregator(api)`
- **Issue**: No validation that extensions are trusted/signed
- **Risk**: Malicious extension could:
  - Use `exec` to run arbitrary commands
  - Access `getFlag` to read internal config
  - Exfiltrate data via `sendMessage`
- **Effort**: 4+ hours (major design change)
- **Fix**:
  - Extension signature verification
  - Permission model (capabilities)
  - Allowlist/denylist
  - Sandboxing (eval restrictions)

### **M3. `process.argv[1]` PII Leakage**
- **Severity**: 🟡 MEDIUM
- **Location**: Lines 80, 82 in `myCustomPrompt`
- **Issue**: `process.argv[1]` may contain:
  - Temporary paths with session IDs
  - User home directory (PII)
  - Internal project structure
- **Impact**: PII in prompt metadata, logs
- **Effort**: 30 min
- **Fix**: Use `__filename` or sanitize

### **M4. Debug Logs in Production**
- **Severity**: 🟡 MEDIUM
- **Logs**:
  - Line 150: Banner
  - Line 201: `[Debug] Aggregator loaded...`
  - Line 229: `[Debug] Commands: [...]`
  - Line 242: Session path
- **Impact**: Noise, performance, information leakage
- **Effort**: 1 hour
- **Fix**: Use structured logger with LOG_LEVEL env var

### **M5. SOLID Violations**
- **Severity**: 🟡 MEDIUM
- **Issues**:
  - **ISP**: Import 40+ symbols, use 10%
  - **SRP**: `main()` does 4 things
  - **DIP**: Direct dependency on concrete `extensionsAggregator`
- **Impact**: Tight coupling, hard to test/extend
- **Effort**: 3 hours (included in refactor)
- **Fix**: Already covered by splitting functions, dependency injection

### **M6. No Graceful Shutdown**
- **Severity**: 🟡 MEDIUM
- **Issue**: No signal handlers (SIGINT, SIGTERM)
- **Impact**: Abrupt termination, session not saved, state loss
- **Effort**: 1 hour
- **Fix**: Add process signal handlers, cleanup before exit

---

## 🟢 LOW PRIORITY / NICE-TO-HAVE

### **L1. Speculative Generality**
- **Issue**: `pluginLoader: undefined` never used
- **Effort**: 10 min
- **Fix**: Remove or implement stub

### **L2. Commented Code**
- **Issue**: Lines 246-247: Vietnamese comments explaining disabled verbose flag
- **Effort**: 5 min
- **Fix**: Remove or convert to proper documentation

### **L3. Inconsistent Language**
- **Issue**: Mixed English/Vietnamese comments
- **Effort**: 15 min
- **Fix**: Standardize on English

### **L4. Missing JSDoc**
- **Issue**: Functions lack documentation
- **Effort**: 1 hour
- **Fix**: Add JSDoc for all exported functions

### **L5. No Unit Tests**
- **Severity**: 🟢 LOW (should be higher but separate task)
- **Effort**: 4-6 hours
- **Fix**: Write tests for:
  - `initializeRuntime()`
  - `ExtensionLoader.load()`
  - `buildExtensionObject()`
  - Error scenarios

---

## 📋 DETAILED REFACTOR PLAN

### **PHASE 1: Immediate Cleanup (1 hour)**
**Goal**: Remove noise, reduce lines, quick wins

**Tasks**:
- [ ] Delete `loadExtensionsForRuntime()` function (lines 37-76)
- [ ] Remove unused imports: `discoverAndLoadExtensions`, `join`, all `create*Tool`
- [ ] Delete `/* eslint-disable */` comment
- [ ] Remove `demoModel` variable (lines 250-254)
- [ ] Delete banner log (line 150)
- [ ] Remove `[Debug]` logs (lines 201, 229)
- [ ] Delete session path log (line 242)
- [ ] Remove commented code lines 246-247

**Verification**:
- File size: ~170 lines (from 300)
- `eslint` passes with no unused vars
- No debug logs remain

---

### **PHASE 2: Type Safety Foundation (2 hours)**
**Goal**: Eliminate all `as any` casts

**Tasks**:
- [ ] Create `src/types/extensions.ts`:
  ```typescript
  export interface ExtensionAPI { /* all methods */ }
  export interface ExtensionCommand { name: string; [key: string]: any }
  export interface Extension { /* all properties */ }
  ```
- [ ] Create `src/types/pi-augmentation.d.ts` to extend Pi SDK types
- [ ] Replace inline `any` types with proper interfaces
- [ ] Validate all method signatures match real Pi SDK

**Verification**:
- `tsc --noEmit` passes with 0 errors
- Search file: 0 occurrences of `as any`
- IDE shows proper autocomplete

---

### **PHASE 3: Extract ExtensionLoader (2 hours)**
**Goal**: Remove duplication, single responsibility

**Tasks**:
- [ ] Create `src/services/extension-loader.ts`
- [ ] Implement:
  - `private extensionTools: ToolDefinition[]`
  - `private extensionCommands: Map<string, ExtensionCommand>`
  - `buildAPI(): ExtensionAPI` - returns api object
  - `async load(aggregator): Promise<boolean>`
  - `getTools(): ToolDefinition[]`
  - `getCommands(): Map<string, ExtensionCommand>`
  - `buildExtensionObject(metadata): Extension`
- [ ] Refactor `main()` to use `ExtensionLoader`
- [ ] Remove duplicate API construction code

**Verification**:
- 0 duplicate code lines
- `ExtensionLoader` unit tested (separate task)
- Mock aggregator in test → verifies collection

---

### **PHASE 4: Split main() into Functions (2 hours)**
**Goal**: SRP, testability, complexity ≤10

**Tasks**:
```typescript
async function initializeRuntime(): Promise<AgentSessionRuntime>
async function loadExtensions(runtime: AgentSessionRuntime): Promise<void>
async function launchInteractiveMode(runtime: AgentSessionRuntime): Promise<void>
```

**Implementation**:
- [ ] `initializeRuntime`:
  - Create `SessionManager`
  - Call `createAgentSessionRuntime(createRuntime, options)`
  - `setCurrentRuntime(runtime)`
  - Wrap in try-catch, validate result
- [ ] `loadExtensions`:
  - Use `ExtensionLoader`
  - Bind to session
  - Refresh commands (with proper error handling)
- [ ] `launchInteractiveMode`:
  - Create `InteractiveMode`
  - Wrap `mode.run()` in try-catch
- [ ] `main()` becomes:
  ```typescript
  export async function main() {
    try {
      const runtime = await initializeRuntime();
      await loadExtensions(runtime);
      await launchInteractiveMode(runtime);
    } catch (err) {
      logger.fatal(err, 'Application startup failed');
      process.exit(1);
    }
  }
  ```

**Verification**:
- Each function ≤20 lines ✓
- Complexity ≤10 ✓
- Unit testable with mocks ✓

---

### **PHASE 5: Error Handling Blanket (2 hours)**
**Goal**: 100% coverage for all async operations

**Tasks**:
- [ ] Wrap `createAgentSessionServices()` in `createRuntime` (line 103)
- [ ] Wrap `createAgentSessionFromServices()` in `createRuntime` (line 127)
- [ ] Fix `ExtensionLoader.load()` error handling (already in Phase 3)
- [ ] Wrap `bindExtensions()` in try-catch with fallback strategy
- [ ] Wrap `refreshCommands()` - either remove try-ignore or log error
- [ ] Add error handling to `ExtensionLoader.buildAPI()` optional methods
- [ ] Graceful degradation strategy:
  - If services fail → log error, exit 1
  - If extensions fail → log warning, continue without
  - If session bind fails → log error, exit 1 (critical)

**Verification**:
- All `await` calls inside try-catch or have `.catch()`
- No `// ignore` comments
- Error messages include context (function, params)

---

### **PHASE 6: Input Validation (2 hours)**
**Goal**: Validate all external inputs

**Tasks**:
- [ ] Validate `cwd` in `initializeRuntime()`:
  ```typescript
  function validateCwd(cwd: string): asserts cwd is string {
    if (!cwd || typeof cwd !== 'string') throw new Error('Invalid cwd');
    if (cwd.includes('..')) throw new Error('Cwd cannot contain ..');
    if (!path.isAbsolute(cwd)) throw new Error('Cwd must be absolute');
  }
  ```
- [ ] Validate `agentDir`
- [ ] In `ExtensionLoader.buildExtensionObject()`:
  - Check tool names unique (line 208)
  - Check no collision with built-in tool names
  - Validate extension metadata (name, version format)
- [ ] Validate `services`, `runtime` parameters not null/undefined

**Verification**:
- Unit tests: invalid inputs throw descriptive errors
- Fuzzing: random inputs handled gracefully

---

### **PHASE 7: Security Hardening (2 hours)**
**Goal**: Fix all security issues

**Tasks**:
- [ ] Sanitize logged paths:
  ```typescript
  function sanitizePath(path: string): string {
    const home = os.homedir();
    return path.replace(home, '~').replace(/\/[^\/]{8,}/g, '/...');
  }
  ```
- [ ] Remove sensitive data from logs:
  - Session path: use `sanitizePath()`
  - Command list: remove in production (debug only)
- [ ] Add extension signature check stub:
  ```typescript
  function verifyExtension(ext: Extension): boolean {
    // TODO: implement proper signature verification
    return true; // placeholder
  }
  ```
- [ ] Fix `process.argv[1]` exposure in `myCustomPrompt`:
  - Replace with `__filename`
  - Or sanitize: `path.basename(process.argv[1])`
- [ ] Add allowlist for extension sources (future)

**Verification**:
- No absolute paths in logs
- No PII in logs
- Extension metadata sanitized

---

### **PHASE 8: Structured Logging (1 hour)**
**Goal**: Replace `console.*` with proper logger

**Tasks**:
- [x] Add a logging dependency — **not needed**: a dependency-free structured logger was implemented instead (no new supply-chain risk, no pino/winston overhead)
- [x] Create `src/logger.ts` — done in Cycle 152: severity filter (`PI_LOG_LEVEL`), pretty/JSON output (`PI_LOG_FORMAT`), tagged instances, default level `warn`
- [x] Replace all `console.log`, `console.warn`, `console.error` with `logger.*` — done in Cycle 152 (43 call sites in 18 files); Gate 1 now rejects any `console.*` in production sources
- [x] Add structured data: `logger.info({ extensions: count }, 'Loaded')` — supported through the `meta` array in JSON mode (`logger.info('Loaded', { extensions: count })`)
- [ ] Set up log rotation (future — the CLI writes to the process stderr, rotation belongs to the supervisor)

**Verification**:
- JSON logs in production mode
- Human-readable in dev mode
- No `console.*` calls remain (except in tests)

---

### **PHASE 9: Graceful Shutdown (1 hour)**
**Goal**: Handle SIGTERM, SIGINT properly

**Tasks**:
- [ ] Add signal handlers in `initializeRuntime()` or `main()`:
  ```typescript
  let shuttingDown = false;
  const signals = ['SIGINT', 'SIGTERM', 'SIGQUIT'];
  for (const signal of signals) {
    process.once(signal, async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      logger.info({ signal }, 'Shutting down gracefully');
      // Cleanup: close session, save state, etc.
      await cleanupRuntime(runtime);
      process.exit(0);
    });
  }
  ```
- [ ] Implement `cleanupRuntime(runtime)`:
  - Close session (if needed)
  - Flush logger
  - Release resources
- [ ] Ensure `mode.run()` responds to shutdown signal

**Verification**:
- `kill -TERM <pid>` → graceful shutdown
- No zombie processes
- State persisted if needed

---

### **PHASE 10: Constants & Configuration (1 hour)**
**Goal**: Remove magic values

**Tasks**:
- [ ] Create `src/constants.ts`:
  ```typescript
  export const EXTENSION = {
    NAME: 'jf-extensions',
    VERSION: '1.0.0',
    DESCRIPTION: 'Extensions from src/extensions',
    SOURCE_INFO: {
      path: __filename,
      source: 'local' as const,
      scope: 'project' as const,
      origin: 'top-level' as const
    }
  };
  ```
- [ ] Replace hardcoded values in `buildExtensionObject()`
- [ ] Define built-in tool names as constant array

**Verification**:
- 0 magic strings/numbers
- All constants defined in one place

---

### **PHASE 11: Final Polish (1 hour)**
**Goal**: Code review, documentation, cleanup

**Tasks**:
- [ ] Add JSDoc to all exported functions
- [ ] Run `prettier --write` formatting
- [ ] Run `eslint --fix` auto-fixes
- [ ] Update `AGENT_METRICS.md` with before/after metrics
- [ ] Update `AGENT_PROFILE.md` with new weaknesses (if any)
- [ ] Update `EVOLUTION.md` with refactor plan
- [ ] Create changelog entry
- [ ] Manual testing:
  - Run CLI, verify extensions load
  - Test error scenarios (kill extension aggregator)
  - Test signals (SIGTERM)

---

## 📅 TIMELINE

| Phase | Hours | Dependencies | Assignee |
|-------|-------|--------------|----------|
| Phase 1: Cleanup | 1 | None | Dev |
| Phase 2: Types | 2 | Phase 1 | Dev |
| Phase 3: ExtensionLoader | 2 | Phase 2 | Dev |
| Phase 4: Split main() | 2 | Phase 3 | Dev |
| Phase 5: Error Handling | 2 | Phase 4 | Dev |
| Phase 6: Validation | 2 | Phase 5 | Dev |
| Phase 7: Security | 2 | Phase 6 | Dev |
| Phase 8: Logging | 1 | Phase 7 | Dev |
| Phase 9: Shutdown | 1 | Phase 8 | Dev |
| Phase 10: Constants | 1 | Phase 9 | Dev |
| Phase 11: Polish | 1 | Phase 10 | Dev |
| **Total** | **16** | - | - |

**Alternative**: Phases 1-3 as **Week 1**, Phases 4-7 as **Week 2**, Phases 8-11 as **Week 3**

---

## 🧪 TESTING PLAN

### **Unit Tests** (4-6 hours, separate task)

**Test files**:
- `src/__tests__/main.unit.test.ts`
- `src/__tests__/extension-loader.test.ts`
- `src/__tests__/types/augmentation.test.ts`

**Coverage targets**:
- `initializeRuntime()`: 100%
- `loadExtensions()`: 100%
- `launchInteractiveMode()`: 100%
- `ExtensionLoader` methods: 100%

**Scenarios**:
- ✅ Happy path (all services succeed)
- ❌ `createAgentSessionServices()` throws
- ❌ `createAgentSessionFromServices()` throws
- ❌ `extensionsAggregator()` throws
- ❌ `bindExtensions()` throws
- ❌ `mode.run()` throws
- ✅ Extensions empty (0 tools, 0 commands)
- ✅ Duplicate tool names (should warn/skip)
- ✅ Invalid cwd, agentDir
- ✅ SIGTERM during startup
- ✅ SIGTERM during InteractiveMode

---

## 📈 METRICS TRACKING

### **Before Refactor**
```
File size: 300 lines
Functions: 3 (0 ≤20 lines)
Complexity: avg 12 (max 15)
as any: 17 occurrences
Dead code: 40 lines
Duplication: 35 lines
Error handling: 20%
Tests: 0%
Grade: C+ (65)
```

### **After Refactor Targets**
```
File size: ~200 lines (main.ts) + 150 lines (new files)
Functions: 6+ (all ≤20 lines)
Complexity: avg ≤8 (max ≤10)
as any: 0 occurrences
Dead code: 0 lines
Duplication: 0 lines
Error handling: 100%
Tests: 80%+ coverage
Grade: A- (90+)
```

---

## 🚀 IMPLEMENTATION CHECKLIST

### **Pre-Refactor**
- [ ] Create backup branch: `git checkout -b refactor/main-cleanup`
- [ ] Run existing tests (if any): `npm test`
- [ ] Document current behavior (screenshots, logs)
- [ ] Set up coverage tool: `npm i -D c8`

### **During Refactor**
- [ ] Commit after each phase (atomic commits)
- [ ] Run linting: `npm run lint`
- [ ] Run type checking: `npm run type-check`
- [ ] Manual smoke test after each phase
- [ ] Update this TODO file with progress

### **Post-Refactor**
- [ ] All phases completed
- [ ] All tests passing: `npm test`
- [ ] Coverage ≥80%: `npm run test:coverage`
- [ ] Lint & type-check passing
- [ ] Prettier formatted
- [ ] Manual E2E test (run CLI, verify functionality)
- [ ] Review with team/code owner
- [ ] Merge to main with protection

---

## 🎯 DEFINITION OF DONE

For each phase:
- [ ] Code implemented
- [ ] Tests written (where applicable)
- [ ] Documentation updated (JSDoc, constants)
- [ ] Linting passes
- [ ] Type checking passes
- [ ] Manual verification completed
- [ ] This TODO updated with ✅

Overall:
- [ ] All phases 1-11 complete
- [ ] `src/main.ts` ≤200 lines
- [ ] Zero `as any` casts
- [ ] Zero debug `console.log` in non-test files
- [ ] All functions ≤20 lines, complexity ≤10
- [ ] 100% error handling coverage
- [ ] 80%+ test coverage
- [ ] Production-ready (no console logs, structured logging, graceful shutdown)

---

## 🔗 RELATED FILES & RESOURCES

### **Files to modify**
- `src/main.ts` - primary
- `src/types/extensions.ts` - new
- `src/types/pi-augmentation.d.ts` - new
- `src/services/extension-loader.ts` - new
- `src/logger.ts` - new
- `src/constants.ts` - new

### **Dependencies to add**
- `pino` or `winston` (logger)
- `c8` (coverage)
- (optional) `yaml` for extension manifests

### **Docs to update**
- `README.md` - if CLI usage changes
- `docs/ARCHITECTURE.md` - new structure
- `docs/AGENT_METRICS.md` - metrics
- `docs/AGENT_PROFILE.md` - weaknesses
- `docs/EVOLUTION.md` - roadmap
- `CHANGELOG.md` - new entry

---

## 📞 ESCALATION & QUESTIONS

**If stuck**:
1. Review Pi SDK types/definitions thoroughly
2. Consult team architect for extension architecture
3. Check `@earendil-works/pi-coding-agent` issue tracker for similar patterns
4. Create spike to test `bindExtensions` behavior

**Open questions**:
- Should we implement extension signature verification now or later?
- Should we support hot-reloading extensions?
- Should we have config file for extension settings?
- What's the exact type of `Extension`? Need to reverse-engineer from Pi SDK

---

## 📊 BURNOUT PREVENTION

This is **16-20 hours** of focused work. Suggestions:
- Split into 3 days (5h/day)
- Pair program for complex types
- Take breaks every 90 minutes
- Celebrate after each phase completion
- Keep this TODO updated with actual time spent

---

**Last updated**: 2025-06-19
**Owner**: TBD (you?)
**Status**: 📝 Planning
 - [x] Refactor createTodoTool in todos-tool.ts (next high-impact)
- [x] Refactor createMasterTool in master-tool.ts (next high-impact)
- [x] Refactor resolveInAllFiles in dependency_tree.ts (already compliant)
- [x] Refactor auto-continue.ts command handler (Cycle 142)
- [x] Refactor prompt-hook-extension.ts command handler (Cycle 156)
- [x] Refactor project-profile.ts detectors (Cycle 156)
- [x] Refactor git/status.ts execute (Cycle 142)
- [x] Refactor AgentTeam in team-manager.ts — **Cycle 153 status**: every method of `AgentTeam` is already ≤23 lines and no method exceeds complexity 10; the remaining debt is the class size (~1000 lines), tracked under the function-length campaign below.
- [ ] Function-length campaign (86 functions > 20 lines after Cycle 165; largest: `capability-system/extension.ts` 56, `context-logger.ts` 36, `session/operations/*` 26–43) — refactor each with characterization tests first, then lower the budget constants in `src/tools/release/quality-budget.ts` (Gate 5 fails when the counters grow).

## ✅ COMPLETED IMPROVEMENTS

- **Cycle 37** (2026-07-16): Workspace coverage expansion - added 13 tests covering SharedWorkspace and AgentWorkspace, achieved ~100% module coverage, improved global function coverage to 93.19%.
- **Cycle 143** (2026-11-27): Updated Vitest/coverage, ESLint, TypeScript-ESLint, and Rimraf; `npm audit` improved from 14 moderate vulnerabilities to 0 with all 1342 tests passing.
- **Cycle 144** (2026-11-27): Repaired the 27-gate Makefile, added blocking secret-scan and compliance-check gates, added `docs/COMPLIANCE.md` and `docs/TESTING_PIPELINE.md`, raised the branch threshold to 80%, and made `make quality` pass end-to-end (+27 tests, 1369 total).
- **Cycle 145** (2026-11-27): Implemented the real CLI contract — `jf --help/--version` no longer hang, prompts run interactively or in print mode, `--continue`/`--session` resume sessions, and `jf session list|info|delete` manage session files (+21 tests, 1390 total).
- **Cycle 146** (2026-11-27): Publish artifact hygiene — the npm tarball now contains only the compiled runtime (369 entries / 276 KB versus 1009 entries / ~4.1 MB); capability plugins and master-tool commands resolve to compiled JavaScript in the published package (5 plugins / 25 capabilities load with zero errors from the extracted tarball), and a blocking package audit rejects forbidden paths (+16 tests, 1406 total).
- **Cycle 147** (2026-11-27): Authored the four missing mandatory documents (`SYSTEM_AUDIT_TEMPLATE.md`, `EDGE_CASES.md`, `SIGN_OFF_CHECKLIST.md`, `GOAL_REFERENCE.md`), turned Gate 27 into a validated sign-off check, and updated `docs/TESTING_PIPELINE.md` (+8 tests, 1414 total).
- **Cycle 148** (2026-11-27): Migrated all 26 direct `console.log`/`console.debug` calls in production sources to the structured/extension loggers (stdout now carries command output only), moved the structured logger to stderr, made Gate 1 fail on new console output, and fixed the EPIPE crash when a consumer closes the pipe early (+12 tests, 1424 total).
- **Cycle 149** (2026-11-27): Replaced the stub gates with real checks — integration/contract/chaos gates execute the built CLI as a subprocess, plus new license, config, observability, performance and concurrent-load gates; the six remaining gates carry explicit dated N/A justifications (+21 tests, 1445 total).
- **Cycle 150** (2026-11-27): Session CLI parity — `jf session create/switch/rename/tag` work against the SDK session format (persistent tags, latest-name semantics, atomic file creation) and `session list|info` display the new metadata (+13 tests, 1458 total).
- **Cycle 151** (2026-11-27): Pi SDK 1.5.0 → 1.7.0 after diffing the published tarballs (`session-manager`, `cli/args` and the package exports unchanged for the APIs the CLI uses), plus a regression test pinning the CLI session directory encoding to the SDK (+3 tests, 1461 total).
- **Cycle 152** (2026-11-27): Structured logging — `src/logger.ts` became the shared core (severity filter, pretty/JSON, tags), all 43 remaining `console.*` call sites were migrated, stdout pollution from the prompt-hook extension was removed and Gate 1 now rejects any `console.*` in production sources (+4 tests, 1465 total).
- **Cycle 153** (2026-11-27): Auto-continue hook refactor — 31 new tests (characterization first), the 93-line factory split into a controller plus a reminder module, and the reminder lookup made total (+31 tests, 1496 total).
- **Cycle 154** (2026-11-27): Quality budget ratchet — ESLint now reports the function-length/complexity violations (188), Gate 5 fails when their count grows (baseline 155/33), and the colliding temp-file names that made the codebase suites flaky were replaced by unique fixtures (+11 tests, 1506 total).
- **Cycle 166** (2026-11-28): Lazy SDK loading in the CLI — the SDK import cost ~1.98 s and was paid by every command, including `--help`. The agent directory is now mirrored in `src/cli/agent-dir.ts` and pinned against `getAgentDir()` of the SDK, the SDK is loaded inside `runAgent` and inside the agent-mode argument parsing, and `parseCliArgs` became asynchronous. `jf --help` went from 1690 ms to 60 ms, `jf session list` from ~1600 ms to 130 ms, and the startup budget of the performance gate was lowered from 3000 ms to 1000 ms — 1707 tests across 166 files.
- **Cycle 165** (2026-11-28): Git capability argument injection hardening — every git capability concatenated user supplied identifiers into the argument vector of a git command, and git parses an argument that starts with `-` as an option: `git checkout -f` silently discarded the uncommitted changes of the working tree (reproduced against a real repository). The new shared module `capabilities/git-command.ts` validates every identifier before the command is built and owns the result shapes that were copy pasted eight times; `add` and `branch` also separate the values with `--`; `git.log` now clamps the count to 1..100. The suite `src/tests/git-capabilities.test.ts` (36 tests) failed on the first run with 9 failures and now passes — 1699 tests across 165 files.
- **Cycle 164** (2026-11-28): Bash executor abort timer fix — the timer that aborts a command past its timeout was cleared only after the awaited call returned, so a rejected execution leaked the timer and fired a late `abort` event on a signal the caller may have reused. The call is now wrapped in `try/finally`; the new suite `src/extensions/tools/__tests__/bash-actions-abort-timer.test.ts` failed on the first run (red), reproduced with the fix stashed, and passes with the fix (green) — 1663 tests across 164 files.
- **Cycle 163** (2026-11-28): Bash action executor refactor — the highest-privilege surface of the project (`src/extensions/tools/bash-actions.ts`) carried the worst violations of the codebase: the argument validation had a complexity of 17, the help builder 13, and five functions were 22 to 32 lines. The validation is now two pure functions (`checkPrimitiveType`, `checkConstraints`), the help is three builders, the meta commands have their own result builders, and every function in the file is now at most 20 lines with a complexity of at most 10 (budget 101 → 94, complexity 21 → 17, lint warnings 122 → 111).
- **Cycle 162** (2026-11-28): SDK entry point and master-tool command refactor — `src/main.ts` (the entry point of the SDK) had no test at all; a new mocked-SDK suite with 10 cases pins the runtime factory and the session manager selection, and the factory is now a 15-line orchestration function. The git status command (51 lines), the master-tool stats command (49 lines) and the capability renderer (27 lines) were split as well, and the three duplicated file sections of the git renderer became one helper (budget 107 → 101, lint warnings 128 → 122).
- **Cycle 161** (2026-11-28): Git status capability bug fix — the `## branch` header of the porcelain output was counted as a staged file, so every call reported one staged file too many; a characterization suite (8 tests) was written first and found the defect, the capability was split into pure parsing helpers, and the registry prompt section and the discovery capability were slimmed as well (budget 110 → 107, complexity 22 → 21, lint warnings 132 → 128).
- **Cycle 160** (2026-11-28): Session operations refactor — the eleven session operations were 21 to 43 lines each and mixed validation, formatting and result building; the formatters moved into `src/tools/session/operations/format.ts`, the validation into guard helpers, and the output stayed byte-identical. 14 function-length violations removed (budget 124 → 110, complexity 23 → 22), lint warnings 147 → 132.
- **Cycle 159** (2026-11-28): Capability system refactor and first test coverage — the extension factory and the execute path were split into focused helpers, 45 new tests cover the registry, the guideline generator, the prompt integration, the renderer, the plugin loader and the extension factory, and a latent crash was fixed (the glob action renderer used `Text` without importing it). The coverage denominator now includes the dynamically loaded capability-system modules: 89.93/81.57/90.10/91.12 (1642 tests).
- **Cycle 158** (2026-11-27): HTTP sub-tool hardening — the network tool went from a 56-line untested function to validated, tested modules: the URL scheme is restricted to http/https, the method is whitelisted, the timeout is clamped to 300 s, the request body is written into an exclusive `mkdtemp` directory with mode `0600` and is always removed, and the sub-tool loader now shares the same validation (+14 tests, 1597 total).
- **Cycle 157** (2026-11-27): Message renderer refactor — the four TUI renderers were split into focused helpers with a shared registration guard (the memory renderer had a complexity of 26), 18 characterization tests were written first and pin the rendered output, the shared colour helpers got their own tests, and the quality budget was lowered from 143/28 to 131/25 (+20 tests, 1583 total).
- **Cycle 157b** (2026-11-27): Flaky-suite root cause — the `dependency_tree` suites no longer change the process working directory (absolute fixture paths in the OS temp folder), the parser worker moved into a shared helper whose promise settles exactly once, and the AST capabilities report the resolved path and the content length on failure.
- **Cycle 156** (2026-11-27): Project profile refactor and session-store performance — the 498-line `src/project-profile.ts` is split into ten focused modules with 22 tests, the risk scan no longer fails open outside a git repository, CODEOWNERS now classifies a repository as a large organisation, and the session store reads bounded head/tail windows instead of whole transcripts (`jf session info` 11.3 s → 1.6 s; the latest name and the tags are now visible in long sessions) (+27 tests, 1563 total).
- **Cycle 155** (2026-11-27): Multi-agent refactor — the 70-line router and the 47-line `spawnChild` were split into focused modules, the tool and the worker runtime got 30 tests, and the quality budget was lowered from 155/33 to 150/32 (+30 tests, 1536 total).
- **Cycle 150** (2026-11-27): Session CLI parity — `jf session create/switch/rename/tag` now work against the SDK session format (persistent tags, latest-name semantics, atomic file creation), and `session list|info` display the new metadata (+13 tests, 1458 total).
- **Cycle 151** (2026-11-27): Pi SDK 1.5.0 → 1.7.0 (the published tarballs were diffed first: `session-manager`, `cli/args` and the package exports are unchanged for the APIs the CLI uses; 0 vulnerabilities) plus `src/tests/sdk-session-layout.test.ts` pinning the CLI's session directory encoding to the SDK's (+3 tests, 1461 total).
- **Cycle 152** (2026-11-27): Structured logging — `src/logger.ts` became the shared core (severity filter, pretty/JSON, tags), all 43 remaining `console.*` call sites were migrated, stdout pollution from the prompt-hook extension was removed and Gate 1 now rejects any `console.*` in production sources (+4 tests, 1465 total).
- **Cycle 153** (2026-11-27): Auto-continue hook refactor — 31 new tests (characterization first), the 93-line factory split into a controller plus a reminder module, and the reminder lookup made total (+31 tests, 1496 total).

## 🔜 NEXT HIGH-IMPACT TASKS

- [x] **P1 — Required operational docs (done in Cycle 147):** All four documents authored; the sign-off gate now validates the checklist.
- [x] **P1 — Logger migration (done in Cycle 148):** 0 `console.log`/`console.debug` calls remain in production sources; Gate 1 and `src/tests/logger-hygiene.test.ts` prevent regressions. Follow-up: 41 `console.error`/`console.warn` calls still bypass the structured logger (P2).
- [x] **P1 — Stub gates (done in Cycle 149):** Gates 9, 10, 16, 17, 18, 21, 24 and 25 now run real checks; Gates 11, 12, 19, 20, 22 and 23 carry dated N/A justifications with revisit triggers (review target 2027-05-27).
- [x] **P2 — Package hygiene (done in Cycle 146):** `files: ["dist", "!dist/**/*.map"]` restricts the tarball to the compiled runtime; Gate 26 audits the content and enforces a 700-file ceiling.
- [x] **P2 — Session CLI parity (done in Cycle 150):** `jf session create/switch/rename/tag` are implemented on the SDK session files and documented in the README and `jf --help`.
- [x] **P2 — Session operations refactor (done in Cycle 160):** every operation is at most 20 lines with a complexity of at most 10, the formatters live in one module and the output is unchanged.
- [x] **P2 — Git status capability (done in Cycle 161):** the branch header is no longer counted as a file, the capability is covered by 8 tests and split into pure parsing helpers.
- [x] **P2 — SDK entry point coverage (done in Cycle 162):** `src/tests/main-runtime.test.ts` pins the runtime factory and `createRuntime` against a mocked SDK.
- [x] **P2 — Bash executor abort timer:** fixed in Cycle 164 with a red-first regression test.
- [ ] **P2 — Unknown option path (accepted):** `jf --bogus` still loads the SDK (~2 s) because only the SDK knows the complete flag list; mirroring the parser would duplicate a hundred lines and drift silently.
- [ ] **P2 — Stale artifact guard:** fail the build when a tracked `.js` file shadows a `.ts` file of the same name in a plugin folder (the `diff.js` defect of Cycle 165; the file was renamed to `diff.js.disabled`, nothing was deleted).
- [ ] **P2 — Timer lifetimes elsewhere:** grep the production sources for the `setTimeout`/`clearTimeout` pairs that are not released in a `finally` block and convert them (the bash executor is the reference implementation).
- [ ] **P2 — Session operations test file:** add `src/tests/session-operations.test.ts` that pins the content and the details of every operation against one fake manager.
- [x] **P2 — Capability system coverage (done in Cycle 159):** the registry, the guideline generator, the prompt integration, the result renderer and the plugin loader are covered by 45 tests, and the extension factory was split into focused helpers.
- [x] **P2 — HTTP tool hardening (done in Cycle 158):** the URL scheme, the method and the timeout are validated, the request body is written into a private temporary directory and removed in every path, and the loader shares the validation.
- [x] **P2 — Session store performance (done in Cycle 156):** the transcript access is bounded (32 KB head and tail windows), ids resolve from the file name, and the metadata of long sessions (latest name, tags) is read from the tail.
- [x] **P2 — Dependency batch (Pi SDK part done in Cycle 151):** the SDK family was upgraded to `^1.7.0` after diffing the published tarballs, and the session directory encoding is pinned by a test against the SDK. limiter/LRU majors and TypeScript 7 stay deferred until dedicated migration batches.
