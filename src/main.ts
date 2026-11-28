/**
 * Agent Configuration & Setup
 * Contains all initialization logic extracted from main.ts
 */

import {
  createAgentSessionServices,
  createAgentSessionFromServices,
  createAgentSessionRuntime,
  getAgentDir,
  SessionManager,
  InteractiveMode,
  type AgentSessionRuntime,
} from '@earendil-works/pi-coding-agent';
import type {
  CreateAgentSessionRuntimeFactory,
  CreateAgentSessionServicesOptions,
  CreateAgentSessionFromServicesOptions,
  CreateAgentSessionResult,
  AgentSessionRuntimeDiagnostic,
} from '@earendil-works/pi-coding-agent';

import { defaultAssistantPrompt } from './prompts/index.js';
import { setCurrentRuntime } from './runtime-context.js';
import { registerAllAddon } from './index.js';
import { detectProjectProfile, writeProjectProfile } from './project-profile.js';
import { logger } from './logger.js';

/** Detect the project profile and record it (never fatal). */
async function detectAndWriteProfile(cwd: string): Promise<void> {
  try {
    const profile = await detectProjectProfile(cwd);
    await writeProjectProfile(profile);
    logger.info('Project profile detected', {
      size: profile.size,
      risk: profile.risk,
      deployment: profile.deployment,
      team: profile.team,
    });
  } catch (err) {
    logger.warn('Project profile detection failed', { error: String(err) });
  }
}

/** The extension factories of the resource loader. */
type ExtensionFactories = NonNullable<
  NonNullable<CreateAgentSessionServicesOptions['resourceLoaderOptions']>['extensionFactories']
>;

/** The options of the SDK service creation. */
function buildServicesOptions(
  cwd: string,
  agentDir: string | undefined,
  addonExtensions: ExtensionFactories
): CreateAgentSessionServicesOptions {
  return {
    cwd,
    agentDir,
    resourceLoaderOptions: {
      promptsOverride: () => ({ prompts: [defaultAssistantPrompt], diagnostics: [] }),
      extensionFactories: [...addonExtensions],
    },
  };
}

/** The services returned by the SDK. */
type AgentServices = Awaited<ReturnType<typeof createAgentSessionServices>>;

/** The options of the SDK session creation. */
function buildSessionOptions(
  services: AgentServices,
  sessionManager: SessionManager,
  sessionStartEvent: CreateAgentSessionFromServicesOptions['sessionStartEvent'],
  tools: CreateAgentSessionFromServicesOptions['customTools']
): CreateAgentSessionFromServicesOptions {
  return {
    services,
    sessionManager,
    sessionStartEvent,
    customTools: tools,
  };
}

/** Assemble the runtime result of the factory. */
function assembleRuntime(result: CreateAgentSessionResult, services: AgentServices) {
  if (!result?.session) {
    throw new Error('createAgentSessionFromServices returned invalid result (missing session)');
  }

  const diagnostics: AgentSessionRuntimeDiagnostic[] = services.diagnostics || [];

  return {
    session: result.session,
    services,
    extensionsResult: result.extensionsResult,
    diagnostics,
    modelFallbackMessage: result.modelFallbackMessage,
  };
}

/**
 * Tạo runtime factory sử dụng addon đã đăng ký
 */
export function createRuntimeFactory(): CreateAgentSessionRuntimeFactory {
  return async (options) => {
    const { cwd, agentDir, sessionManager, sessionStartEvent } = options;

    // 1. Detect and record project profile (for quality thresholds)
    await detectAndWriteProfile(cwd);

    const { tools, extensions: addonExtensions } = registerAllAddon(cwd);
    const servicesOptions = buildServicesOptions(cwd, agentDir, addonExtensions);
    const services = await createAgentSessionServices(servicesOptions);
    const sessionOptions = buildSessionOptions(services, sessionManager, sessionStartEvent, tools);
    const result: CreateAgentSessionResult = await createAgentSessionFromServices(sessionOptions);

    return assembleRuntime(result, services);
  };
}

/**
 * Khởi động agent với cwd tùy chọn
 */
export async function main(cwd: string = process.cwd()): Promise<void> {
  const runtime = await createRuntime({ cwd });
  await new InteractiveMode(runtime, {}).run();
}

export interface RuntimeOptions {
  /** Working directory of the agent session. */
  cwd?: string;
  /** Explicit session file to resume. */
  sessionFile?: string;
  /** Resume the most recent session of the working directory. */
  resume?: boolean;
}

/**
 * Tạo runtime cho CLI, tôn trọng session được yêu cầu resume
 */
export async function createRuntime(options: RuntimeOptions = {}): Promise<AgentSessionRuntime> {
  const cwd = options.cwd ?? process.cwd();
  const sessionManager = createSessionManager(cwd, options);
  const runtime = await createAgentSessionRuntime(createRuntimeFactory(), {
    cwd,
    agentDir: getAgentDir(),
    sessionManager,
  });
  setCurrentRuntime(runtime);
  return runtime;
}

function createSessionManager(cwd: string, options: RuntimeOptions): SessionManager {
  if (options.sessionFile) {
    return SessionManager.open(options.sessionFile);
  }
  if (options.resume) {
    return SessionManager.continueRecent(cwd);
  }
  return SessionManager.create(cwd);
}
