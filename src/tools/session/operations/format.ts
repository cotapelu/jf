import type { SessionMetadata } from '../registry.js';

/** The human readable summary of one session. */
export function formatSessionInfo(meta: SessionMetadata, childCount: number): string {
  return [
    '📄 Session Info:',
    `ID: ${meta.id}`,
    `Name: ${meta.name ?? '(unnamed)'}`,
    `State: ${meta.state}`,
    `Active: ${meta.isActive}`,
    `Tags: ${meta.tags.length > 0 ? meta.tags.join(', ') : '(none)'}`,
    `File: ${meta.filePath}`,
    `Parent: ${meta.parentId ?? '(none)'}`,
    `Created: ${meta.createdAt.toLocaleString()}`,
    `Children: ${childCount}`,
  ].join('\n');
}

/** The human readable summary of the session tree. */
export function formatSessionStatus(
  active: SessionMetadata | null,
  root: SessionMetadata | null,
  childCount: number,
  diagnostics: { totalSessions: number; disposedCount: number; historySize: number }
): string {
  const activeName = active?.name ? `("${active.name}")` : '';
  return [
    '📊 Session Status:',
    `Active Session: ${active?.id ?? 'none'} ${activeName}`,
    `Root Session: ${root?.id ?? 'none'}`,
    `Total Sessions: ${diagnostics.totalSessions}`,
    `Children: ${childCount}`,
    `Disposed: ${diagnostics.disposedCount}`,
    `History Entries: ${diagnostics.historySize}`,
  ].join('\n');
}

/** The system metrics reported by the diagnostics operation. */
export interface SystemMetrics {
  memory: NodeJS.MemoryUsage;
  uptime: number;
  nodeVersion: string;
  platform: string;
}

/** The session counters of the diagnostics report. */
export function formatDiagnosticCounters(diagnostics: {
  totalSessions: number;
  activeSessionId: string | null;
  rootSessionId: string | null;
  childCount: number;
  disposedCount: number;
  historySize: number;
}): string[] {
  return [
    '🔍 Diagnostics:',
    `Total Sessions: ${diagnostics.totalSessions}`,
    `Active: ${diagnostics.activeSessionId}`,
    `Root: ${diagnostics.rootSessionId}`,
    `Children: ${diagnostics.childCount}`,
    `Disposed: ${diagnostics.disposedCount}`,
    `History Size: ${diagnostics.historySize}`,
  ];
}

/** The system part of the diagnostics report. */
export function formatSystemMetrics(system: SystemMetrics): string[] {
  return [
    `System Uptime: ${system.uptime.toFixed(2)}s`,
    `Node: ${system.nodeVersion} (${system.platform})`,
    `Memory (RSS): ${(system.memory.rss / 1024 / 1024).toFixed(2)} MB`,
  ];
}

/** The human readable diagnostics report. */
export function formatDiagnostics(
  diagnostics: Parameters<typeof formatDiagnosticCounters>[0],
  system: SystemMetrics,
  registryState: string
): string {
  return [
    ...formatDiagnosticCounters(diagnostics),
    ...formatSystemMetrics(system),
    '',
    `Registry State:\n${registryState}`,
  ].join('\n');
}

/** One line of the operation history. */
export function formatHistoryEntry(entry: {
  timestamp: Date;
  operation: string;
  sessionId: string;
  details: unknown;
}): string {
  return `${entry.timestamp.toLocaleTimeString()} [${entry.operation}] ${entry.sessionId} - ${JSON.stringify(entry.details)}`;
}

/** The result message of the tag operation. */
export function formatTagResult(
  action: 'add' | 'remove',
  tags: string[],
  meta: SessionMetadata
): string {
  const verb = action === 'add' ? 'Added' : 'Removed';
  const current = meta.tags.join(', ') || '(none)';
  return `🏷️ ${verb} tags ${tags.join(', ')} to session ${meta.id}. Current tags: ${current}`;
}

/** The details of the info operation. */
export function sessionDetails(meta: SessionMetadata, childCount: number) {
  return {
    id: meta.id,
    name: meta.name,
    state: meta.state,
    isActive: meta.isActive,
    tags: meta.tags,
    filePath: meta.filePath,
    parentId: meta.parentId,
    createdAt: meta.createdAt.toISOString(),
    childCount,
  };
}

/** The short description of a session used in the status details. */
export function sessionSummary(meta: SessionMetadata | null) {
  return meta ? { id: meta.id, name: meta.name, filePath: meta.filePath } : null;
}
