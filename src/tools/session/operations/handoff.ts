import type { MultiSessionManager } from '../manager.js';
import { buildHandoffBusPaths } from '../handoff.js';
import fs from 'node:fs/promises';
import path from 'node:path';

function ensureDir(dir: string) {
  return fs.mkdir(dir, { recursive: true });
}

function nowISO(): string {
  return new Date().toISOString();
}

/** The contract of a child session. */
interface ChildContract {
  mission: string;
  allowedFiles?: string[];
  outputPath?: string;
  doneCriteria?: string[];
}

/** The bullet list of the allowed files. */
function formatAllowedFiles(allowedFiles?: string[]): string {
  return (allowedFiles ?? []).map((file) => `- ${file}`).join('\n') || '(none)';
}

/** The checklist of the done criteria. */
function formatDoneCriteria(doneCriteria?: string[]): string {
  return (doneCriteria ?? []).map((criterion) => `- [ ] ${criterion}`).join('\n') || '(none)';
}

/** The sections of the contract file. */
function formatContractSections(
  contract: ChildContract,
  outputPath: string
): string[] {
  return [
    `## Mission\n${contract.mission}\n`,
    `## Allowed Files\n${formatAllowedFiles(contract.allowedFiles)}\n`,
    `## Output Path\n${outputPath}\n`,
    `## Done Criteria\n${formatDoneCriteria(contract.doneCriteria)}\n`,
  ];
}

function buildContractContent(
  params: { name?: string; contract: ChildContract },
  busPaths: { sessionId: string; outputFile: string }
): string {
  const { contract } = params;
  const name = params.name ?? 'child';
  const outputPath = contract.outputPath ?? busPaths.outputFile;
  const header = `# Contract for ${name}\nSessionID: ${busPaths.sessionId}\nCreated: ${nowISO()}\n\n`;
  return header + formatContractSections(contract, outputPath).join('\n');
}

/** The status file written when a child is prepared. */
function pendingStatus(mission: string, outputPath: string): string {
  return JSON.stringify(
    {
      status: 'pending',
      createdAt: nowISO(),
      mission,
      outputPath,
    },
    null,
    2
  );
}

async function writeContractFiles(
  busPaths: { busFile: string; statusFile: string; outputFile: string },
  contractContent: string,
  contract: { mission: string; outputPath?: string }
): Promise<void> {
  await ensureDir(path.dirname(busPaths.busFile));
  await fs.writeFile(busPaths.busFile, contractContent, 'utf8');
  const statusContent = pendingStatus(contract.mission, contract.outputPath ?? busPaths.outputFile);
  await fs.writeFile(busPaths.statusFile, statusContent, 'utf8');
}

/** The details of the prepare_child operation. */
function prepareDetails(
  meta: { id: string; name?: string },
  busPaths: { busFile: string; statusFile: string; outputFile: string },
  outputPath: string
) {
  return {
    operation: 'prepare_child',
    sessionId: meta.id,
    contractPath: busPaths.busFile,
    outputPath,
    statusPath: busPaths.statusFile,
    busPaths,
  };
}

/** Create the child session that carries the contract. */
async function createContractChild(
  mgr: MultiSessionManager,
  params: { name?: string; tags?: string[] }
): Promise<{ id: string; name?: string }> {
  const meta = await mgr.createChild({
    name: params.name,
    tags: ['child', 'handoff', ...(params.tags ?? [])],
  });
  return { id: meta.id, name: meta.name };
}

export async function operationPrepareChild(
  mgr: MultiSessionManager,
  params: { name?: string; tags?: string[]; contract: ChildContract }
): Promise<any> {
  const contract = params.contract;
  if (!contract?.mission) {
    throw new Error('contract.mission is required for prepare_child');
  }
  const busPaths = buildHandoffBusPaths(`child-${Date.now()}`);
  await writeContractFiles(busPaths, buildContractContent(params, busPaths), contract);
  const meta = await createContractChild(mgr, params);
  const outputPath = contract.outputPath ?? busPaths.outputFile;
  const message = `Prepared child ${meta.id} (${meta.name}). Contract written to ${busPaths.busFile}`;
  return {
    content: [{ type: 'text', text: message }],
    details: prepareDetails(meta, busPaths, outputPath),
  };
}

/** The session id of the child operations. */
function resolveChildSessionId(
  mgr: MultiSessionManager,
  sessionId: string | undefined,
  errorMessage: string
): string {
  const active = mgr.getActive();
  if (!active) throw new Error(errorMessage);
  return sessionId ?? active.id;
}

export async function operationChildRead(
  mgr: MultiSessionManager,
  params: { sessionId?: string }
): Promise<any> {
  const sessionId = resolveChildSessionId(mgr, params.sessionId, 'No active session');
  const busPaths = buildHandoffBusPaths(sessionId);
  let contract: string;
  try {
    contract = await fs.readFile(busPaths.busFile, 'utf8');
  } catch {
    throw new Error(
      `Contract not found for session ${sessionId}. Did you use prepare_child?`
    );
  }
  return {
    content: [{ type: 'text', text: contract }],
    details: { operation: 'child_read', sessionId, contractPath: busPaths.busFile },
  };
}

/** The status file written when a child reports its output. */
function completedStatus(outputPath: string, checkpoint?: string): string {
  return JSON.stringify(
    {
      status: 'completed',
      completedAt: nowISO(),
      lastCheckpoint: checkpoint ?? null,
      outputPath,
    },
    null,
    2
  );
}

/** Write the output of a child and its status file. */
async function writeChildArtifacts(
  busPaths: { outputFile: string; statusFile: string },
  content: string,
  checkpoint?: string
): Promise<void> {
  await ensureDir(path.dirname(busPaths.outputFile));
  await fs.writeFile(busPaths.outputFile, content, 'utf8');
  await fs.writeFile(busPaths.statusFile, completedStatus(busPaths.outputFile, checkpoint), 'utf8');
}

export async function operationChildWrite(
  mgr: MultiSessionManager,
  params: { sessionId?: string; content: string; checkpoint?: string }
): Promise<any> {
  const sessionId = resolveChildSessionId(
    mgr,
    params.sessionId,
    'No active session - child_write must be called from within child session'
  );
  if (!params.content) throw new Error('content is required for child_write');
  const busPaths = buildHandoffBusPaths(sessionId);
  await writeChildArtifacts(busPaths, params.content, params.checkpoint);
  mgr.addTags(sessionId, 'completed');
  const message = `Output written to ${busPaths.outputFile}. Status updated.`;
  return {
    content: [{ type: 'text', text: message }],
    details: childWriteDetails(sessionId, busPaths),
  };
}

/** The details of the child_write operation. */
function childWriteDetails(
  sessionId: string,
  busPaths: { outputFile: string; statusFile: string }
) {
  return {
    operation: 'child_write',
    sessionId,
    outputPath: busPaths.outputFile,
    statusPath: busPaths.statusFile,
  };
}

/** The output and the status of a finished child. */
async function readChildArtifacts(busPaths: {
  outputFile: string;
  statusFile: string;
}): Promise<{ output: string; status: string }> {
  const [output, status] = await Promise.all([
    fs.readFile(busPaths.outputFile, 'utf8'),
    fs.readFile(busPaths.statusFile, 'utf8'),
  ]);
  return { output, status };
}

/** Read the artifacts of a child and report a readable error. */
async function readChildArtifactsOrFail(
  sessionId: string,
  busPaths: { outputFile: string; statusFile: string }
): Promise<{ output: string; status: string }> {
  try {
    return await readChildArtifacts(busPaths);
  } catch {
    throw new Error(
      `Output or status not found for session ${sessionId}. Child may not have completed.`
    );
  }
}

/** The details of the parent_read operation. */
function parentReadDetails(
  sessionId: string,
  output: string,
  status: string,
  busPaths: { outputFile: string; statusFile: string }
) {
  return {
    operation: 'parent_read',
    sessionId,
    output,
    status: JSON.parse(status),
    outputPath: busPaths.outputFile,
    statusPath: busPaths.statusFile,
  };
}

export async function operationParentRead(
  mgr: MultiSessionManager,
  params: { sessionId: string }
): Promise<any> {
  if (!params.sessionId) throw new Error('sessionId is required for parent_read');
  const meta = mgr.get(params.sessionId);
  if (!meta) throw new Error(`Session not found: ${params.sessionId}`);
  const busPaths = buildHandoffBusPaths(params.sessionId);
  const artifacts = await readChildArtifactsOrFail(params.sessionId, busPaths);
  const { output, status } = artifacts;
  const message = `Output from ${params.sessionId}:\n${output}\n\nStatus:\n${status}`;
  return {
    content: [{ type: 'text', text: message }],
    details: parentReadDetails(params.sessionId, output, status, busPaths),
  };
}

/** The status file written when a child is completed by the parent. */
function completedByParentStatus(outputPath: string): string {
  return JSON.stringify(
    {
      status: 'completed',
      completedAt: nowISO(),
      outputPath,
    },
    null,
    2
  );
}

export async function operationCompleteChild(
  mgr: MultiSessionManager,
  params: { sessionId?: string }
): Promise<any> {
  const active = mgr.getActive();
  const sessionId = params.sessionId ?? active?.id;
  if (!sessionId) throw new Error('No session specified');
  const busPaths = buildHandoffBusPaths(sessionId);
  await fs.writeFile(busPaths.statusFile, completedByParentStatus(busPaths.outputFile), 'utf8');
  mgr.addTags(sessionId, 'completed');
  return {
    content: [{ type: 'text', text: `Child ${sessionId} marked completed.` }],
    details: {
      operation: 'complete_child',
      sessionId,
      statusPath: busPaths.statusFile,
    },
  };
}
