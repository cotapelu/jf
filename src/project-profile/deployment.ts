/**
 * Deployment detection: cloud providers, serverless platforms, edge runtimes.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { logger } from '../logger.js';
import type { Evidence } from './types.js';

const CLOUD_INDICATORS: Record<string, RegExp> = {
  aws: /@aws-sdk|aws-sdk|aws-cdk|serverless-aws/i,
  gcp: /@google-cloud|gcp|firebase|gcloud/i,
  azure: /@azure|azure-sdk|azure-functions/i,
};

const SERVERLESS_INDICATORS: Record<string, RegExp> = {
  serverless: /serverless\.yml|serverless\.json|\.lambda\.ts/i,
  vercel: /vercel|next\.js/i,
  netlify: /netlify/i,
};

const EDGE_INDICATORS: Record<string, RegExp> = {
  cloudflare: /cloudflare|workers|@cloudflare\/kv/i,
  fastly: /fastly|compute@edge/i,
};

const INFRASTRUCTURE_DIRECTORIES = ['infra', 'terraform', 'kubernetes', 'k8s', 'helm'];

/** Return the first indicator whose pattern matches the haystack. */
function matchIndicator(indicators: Record<string, RegExp>, haystack: string): string | undefined {
  for (const [name, regex] of Object.entries(indicators)) {
    if (regex.test(haystack)) return name;
  }
  return undefined;
}

/** Detect an on-prem setup from the docker compose file. */
async function isOnPrem(cwd: string): Promise<boolean> {
  try {
    const content = await fs.readFile(path.join(cwd, 'docker-compose.yml'), 'utf-8');
    return (
      content.includes('host.docker.internal') ||
      /192\.168|10\.|172\.(1[6-9]|2[0-9]|3[0-1])/.test(content)
    );
  } catch {
    return false;
  }
}

/** Find an infrastructure directory that implies a cloud deployment. */
async function findInfrastructureDirectory(cwd: string): Promise<string | null> {
  for (const directory of INFRASTRUCTURE_DIRECTORIES) {
    try {
      await fs.access(path.join(cwd, directory));
      return directory;
    } catch {
      continue;
    }
  }
  return null;
}

/** Deployment model derived from the package manifest. */
interface ManifestSignals {
  dependencies: string;
  scripts: string;
}

/** Read the dependency and script signals of the package manifest. */
async function readManifestSignals(cwd: string): Promise<ManifestSignals> {
  const pkg = JSON.parse(await fs.readFile(path.join(cwd, 'package.json'), 'utf-8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  return {
    dependencies: Object.keys(deps).join(' ').toLowerCase(),
    scripts: JSON.stringify(pkg.scripts || {}),
  };
}

/** Classify the cloud or serverless deployment from the manifest signals. */
function classifyPlatform(
  signals: ManifestSignals,
  evidence: Evidence,
): 'cloud' | 'serverless' | null {
  const cloud = matchIndicator(CLOUD_INDICATORS, signals.dependencies);
  if (cloud) {
    evidence.cloudProvider = cloud;
    return 'cloud';
  }

  const serverless = matchIndicator(SERVERLESS_INDICATORS, `${signals.dependencies} ${signals.scripts}`);
  if (serverless) {
    evidence.serverlessPlatform = serverless;
    return 'serverless';
  }

  return null;
}

/** Classify the deployment from the manifest signals. */
function classifyFromManifest(
  signals: ManifestSignals,
  evidence: Evidence,
): 'cloud' | 'serverless' | 'edge' | null {
  const platform = classifyPlatform(signals, evidence);
  if (platform) return platform;

  const edge = matchIndicator(EDGE_INDICATORS, signals.dependencies);
  if (edge) {
    evidence.edgePlatform = edge;
    return 'edge';
  }

  return null;
}

/** Detect the deployment model of the project. */
export async function detectDeployment(
  cwd: string,
  evidence: Evidence,
): Promise<'cloud' | 'on-prem' | 'serverless' | 'edge'> {
  try {
    const signals = await readManifestSignals(cwd);
    const classified = classifyFromManifest(signals, evidence);
    if (classified) return classified;

    if (await isOnPrem(cwd)) return 'on-prem';

    const infrastructureDirectory = await findInfrastructureDirectory(cwd);
    if (infrastructureDirectory) evidence.infrastructureDirectory = infrastructureDirectory;
    return 'cloud';
  } catch (error) {
    logger.warn('[ProjectProfile] Deployment detection failed', { error: String(error) });
    return 'cloud';
  }
}
