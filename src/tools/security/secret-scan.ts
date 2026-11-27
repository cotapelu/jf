import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

export interface SecretFinding {
  file: string;
  line: number;
  ruleId: string;
  redacted: string;
}

interface SecretRule {
  id: string;
  source: string;
  flags: string;
  valueGroup?: number;
}

const MAX_FILE_BYTES = 1_000_000;

const IGNORED_DIRECTORIES = new Set([".git", "node_modules", "dist", "coverage", ".tmp", ".cache"]);

const SKIPPED_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip", ".gz", ".tgz",
  ".woff", ".woff2", ".ttf", ".eot", ".mp3", ".mp4", ".wasm", ".so", ".dylib", ".dll",
  ".exe", ".class", ".jar", ".node",
]);

const PLACEHOLDER_MARKERS = [
  "test", "example", "dummy", "fake", "sample", "placeholder", "changeme",
  "your", "xxx", "todo", "mock", "redacted", "notreal", "insert", "replace",
];

const PUBLIC_EXAMPLE_VALUES = new Set(["AKIAIOSFODNN7EXAMPLE"]);

const SECRET_RULES: readonly SecretRule[] = [
  { id: "aws-access-key-id", source: "\\bAKIA[0-9A-Z]{16}\\b", flags: "g" },
  {
    id: "aws-secret-access-key",
    source: "\\baws_secret_access_key\\b\\s*[:=]\\s*[\"']([A-Za-z0-9/+=]{40})[\"']",
    flags: "gi",
    valueGroup: 1,
  },
  { id: "github-token", source: "\\bgh[pousr]_[A-Za-z0-9]{30,}\\b", flags: "g" },
  { id: "gitlab-token", source: "\\bglpat-[A-Za-z0-9_-]{20,}\\b", flags: "g" },
  { id: "slack-token", source: "\\bxox[baprs]-[A-Za-z0-9-]{10,}\\b", flags: "g" },
  { id: "stripe-live-key", source: "\\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\\b", flags: "g" },
  { id: "google-api-key", source: "\\bAIza[0-9A-Za-z_-]{35}\\b", flags: "g" },
  { id: "npm-token", source: "\\bnpm_[A-Za-z0-9]{36}\\b", flags: "g" },
  { id: "private-key-block", source: "-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----", flags: "g" },
  {
    id: "jwt-token",
    source: "\\beyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}\\b",
    flags: "g",
  },
  {
    id: "generic-password",
    source: "\\b(?:password|passwd|secret|client[_-]?secret)\\b\\s*[:=]\\s*[\"']([^\"'\\s]{8,})[\"']",
    flags: "gi",
    valueGroup: 1,
  },
  {
    id: "generic-api-key",
    source: "\\b(?:api[_-]?key|access[_-]?token|auth[_-]?token)\\b\\s*[:=]\\s*[\"']([^\"'\\s]{8,})[\"']",
    flags: "gi",
    valueGroup: 1,
  },
];

export function redact(value: string): string {
  if (value.length <= 8) {
    return "***";
  }
  return `${value.slice(0, 4)}***(${value.length})`;
}

export function isLikelyPlaceholder(value: string): boolean {
  if (isEnvReference(value)) {
    return true;
  }
  if (containsPlaceholderMarker(value)) {
    return true;
  }
  return /^[A-Z0-9_]+$/.test(value);
}

function isEnvReference(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.startsWith("$") ||
    normalized.includes("${") ||
    normalized.includes("process.env") ||
    normalized.includes("env.")
  );
}

function containsPlaceholderMarker(value: string): boolean {
  const normalized = value.toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => normalized.includes(marker));
}

function countCharacterClasses(value: string): number {
  const patterns = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/];
  return patterns.filter((pattern) => pattern.test(value)).length;
}

function looksLikeSecret(value: string): boolean {
  if (value.length < 12 || /[(){}\[\]\\^$*+?|]/.test(value)) {
    return false;
  }
  return countCharacterClasses(value) >= 3 || value.length >= 24;
}

function isReportable(rule: SecretRule, value: string): boolean {
  if (PUBLIC_EXAMPLE_VALUES.has(value) || isEnvReference(value)) {
    return false;
  }
  if (!rule.id.startsWith("generic-")) {
    return true;
  }
  if (containsPlaceholderMarker(value) || /^[A-Z0-9_]+$/.test(value)) {
    return false;
  }
  if (rule.id === "generic-password") {
    return value.length >= 8 && countCharacterClasses(value) >= 2;
  }
  return looksLikeSecret(value);
}

function matchRule(rule: SecretRule, line: string, filePath: string, lineNumber: number): SecretFinding[] {
  const findings: SecretFinding[] = [];
  const pattern = new RegExp(rule.source, rule.flags);
  let match = pattern.exec(line);
  while (match !== null) {
    const value = rule.valueGroup === undefined ? match[0] : (match[rule.valueGroup] ?? "");
    if (value && isReportable(rule, value)) {
      findings.push({ file: filePath, line: lineNumber, ruleId: rule.id, redacted: redact(value) });
    }
    match = pattern.exec(line);
  }
  return findings;
}

export function scanText(content: string, filePath: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  content.split(/\r?\n/).forEach((line, index) => {
    if (line.includes("jf-allow-secret")) {
      return;
    }
    for (const rule of SECRET_RULES) {
      findings.push(...matchRule(rule, line, filePath, index + 1));
    }
  });
  return findings;
}

function isScannable(name: string, absolutePath: string): boolean {
  if (name === "package-lock.json") {
    return false;
  }
  if (SKIPPED_EXTENSIONS.has(extname(name).toLowerCase())) {
    return false;
  }
  try {
    return statSync(absolutePath).size <= MAX_FILE_BYTES;
  } catch {
    return false;
  }
}

function isIgnoredDirectory(name: string): boolean {
  return IGNORED_DIRECTORIES.has(name) || name.startsWith("evo-test-") || name === "__tests__";
}

function collectFiles(root: string, current: string, collected: string[]): string[] {
  let entries;
  try {
    entries = readdirSync(current, { withFileTypes: true });
  } catch {
    return collected;
  }
  for (const entry of entries) {
    const absolutePath = join(current, entry.name);
    if (entry.isDirectory() && !isIgnoredDirectory(entry.name)) {
      collectFiles(root, absolutePath, collected);
    } else if (entry.isFile() && isScannable(entry.name, absolutePath)) {
      collected.push(relative(root, absolutePath));
    }
  }
  return collected;
}

function scanFile(absolutePath: string, relativePath: string): SecretFinding[] {
  let content: string;
  try {
    content = readFileSync(absolutePath, "utf8");
  } catch {
    return [];
  }
  if (content.includes("\0")) {
    return [];
  }
  return scanText(content, relativePath);
}

export function scanDirectory(root: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  for (const file of collectFiles(root, root, [])) {
    findings.push(...scanFile(join(root, file), file));
  }
  return findings;
}

function resolveRoot(argv: string[]): string {
  const index = argv.indexOf("--path");
  const candidate = index >= 0 ? argv[index + 1] : argv[0];
  return candidate && !candidate.startsWith("--") ? candidate : process.cwd();
}

export async function main(argv: string[]): Promise<number> {
  const root = resolveRoot(argv);
  const findings = scanDirectory(root);
  if (findings.length === 0) {
    process.stdout.write("✓ No hardcoded secrets detected\n");
    return 0;
  }
  for (const finding of findings) {
    process.stderr.write(`❌ ${finding.file}:${finding.line} [${finding.ruleId}] ${finding.redacted}\n`);
  }
  process.stderr.write(`❌ ${findings.length} potential secret(s) detected\n`);
  return 1;
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
