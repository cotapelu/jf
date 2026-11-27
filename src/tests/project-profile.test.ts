import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  adaptQualityConfig,
  detectProjectProfile,
  loadOverride,
  writeProjectProfile,
  type ProjectProfile,
} from "../project-profile.js";

let workspace: string;

function writePackageJson(contents: Record<string, unknown>): void {
  writeFileSync(join(workspace, "package.json"), JSON.stringify(contents), "utf-8");
}

describe("project profile detection", () => {
  beforeEach(() => {
    workspace = mkdtempSync(join(tmpdir(), "jf-profile-"));
  });

  afterEach(() => {
    rmSync(workspace, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("classifies an empty project as small, conservatively risky, cloud and solo", async () => {
    const profile = await detectProjectProfile(workspace);

    expect(profile.size).toBe("small");
    // Outside a git repository the keyword scan cannot run, so the conservative
    // fallback applies instead of reporting "low" risk.
    expect(profile.risk).toBe("medium");
    expect(profile.deployment).toBe("cloud");
    expect(profile.team).toBe("solo");
  });

  it("reports a high risk when a compliance document exists and the scan fails", async () => {
    mkdirSync(join(workspace, "docs"), { recursive: true });
    writeFileSync(join(workspace, "docs", "COMPLIANCE.md"), "# Compliance\n", "utf-8");

    const profile = await detectProjectProfile(workspace);

    expect(profile.risk).toBe("high");
  });

  it("collects the size evidence", async () => {
    mkdirSync(join(workspace, "src"), { recursive: true });
    writeFileSync(join(workspace, "src", "index.ts"), "export const a = 1;\n", "utf-8");
    writeFileSync(join(workspace, "src", "index.test.ts"), "export const b = 2;\n", "utf-8");
    writePackageJson({ dependencies: { yaml: "1.0.0" }, devDependencies: { vitest: "1.0.0" } });

    const profile = await detectProjectProfile(workspace);

    expect(profile.evidence.fileCount).toBe(2);
    expect(profile.evidence.loc).toBe(2);
    expect(profile.evidence.testCount).toBe(1);
    expect(profile.evidence.dependencyCount).toBe(2);
  });

  it("detects a cloud provider from the dependencies", async () => {
    writePackageJson({ dependencies: { "@aws-sdk/client-s3": "3.0.0" } });

    const profile = await detectProjectProfile(workspace);

    expect(profile.deployment).toBe("cloud");
    expect(profile.evidence.cloudProvider).toBe("aws");
  });

  it("detects a serverless platform from the scripts", async () => {
    writePackageJson({ scripts: { build: "vercel build" } });

    const profile = await detectProjectProfile(workspace);

    expect(profile.deployment).toBe("serverless");
    expect(profile.evidence.serverlessPlatform).toBe("vercel");
  });

  it("detects an edge platform from the dependencies", async () => {
    writePackageJson({ dependencies: { "@cloudflare/kv": "1.0.0" } });

    const profile = await detectProjectProfile(workspace);

    expect(profile.deployment).toBe("edge");
    expect(profile.evidence.edgePlatform).toBe("cloudflare");
  });

  it("detects an on-prem deployment from the docker compose file", async () => {
    writePackageJson({ name: "demo" });
    writeFileSync(
      join(workspace, "docker-compose.yml"),
      "services:\n  app:\n    network_mode: host.docker.internal\n",
      "utf-8",
    );

    const profile = await detectProjectProfile(workspace);

    expect(profile.deployment).toBe("on-prem");
  });

  it("treats a repository with CODEOWNERS as a large organisation", async () => {
    writeFileSync(join(workspace, "CODEOWNERS"), "* @team\n", "utf-8");
    writePackageJson({ name: "demo" });

    const profile = await detectProjectProfile(workspace);

    expect(profile.team).toBe("large-org");
    expect(profile.evidence.hasCODEOWNERS).toBe(true);
  });

  it("records the infrastructure directory as evidence", async () => {
    mkdirSync(join(workspace, "terraform"), { recursive: true });
    writePackageJson({ name: "demo" });

    const profile = await detectProjectProfile(workspace);

    expect(profile.deployment).toBe("cloud");
    expect(profile.evidence.infrastructureDirectory).toBe("terraform");
  });

  it("keeps the size classification for a large dependency count", async () => {
    const dependencies: Record<string, string> = {};
    for (let index = 0; index < 60; index += 1) dependencies[`dep-${index}`] = "1.0.0";
    writePackageJson({ dependencies });

    const profile = await detectProjectProfile(workspace);

    expect(profile.size).toBe("large");
    expect(profile.evidence.dependencyCount).toBe(60);
  });

  it("classifies a large project by its line count", async () => {
    mkdirSync(join(workspace, "src"), { recursive: true });
    const content = Array.from({ length: 120_000 }, (_, index) => `export const v${index} = ${index};`).join("\n");
    writeFileSync(join(workspace, "src", "big.ts"), content, "utf-8");

    const profile = await detectProjectProfile(workspace);

    expect(profile.size).toBe("large");
    expect(profile.evidence.loc).toBeGreaterThan(100_000);
  });
});

describe("quality configuration", () => {
  const base: ProjectProfile = {
    size: "medium",
    risk: "medium",
    deployment: "cloud",
    team: "small",
    evidence: {},
  };

  it("keeps the defaults for a medium project", () => {
    const config = adaptQualityConfig(base);

    expect(config).toEqual({
      maxFunctionLines: 20,
      maxComplexity: 10,
      minCoverage: 0.8,
      securityScanLevel: "high",
      requirePerformanceGates: true,
      requireComplianceMatrix: true,
      requiredPRReviews: 1,
      slaInitialReviewHours: 24,
    });
  });

  it("relaxes the thresholds for a small project", () => {
    const config = adaptQualityConfig({ ...base, size: "small" });

    expect(config.maxFunctionLines).toBe(25);
    expect(config.minCoverage).toBe(0.75);
    expect(config.requirePerformanceGates).toBe(false);
    expect(config.requireComplianceMatrix).toBe(false);
  });

  it("tightens the thresholds for a large project", () => {
    const config = adaptQualityConfig({ ...base, size: "large" });

    expect(config.maxFunctionLines).toBe(15);
    expect(config.minCoverage).toBe(0.85);
    expect(config.securityScanLevel).toBe("critical");
  });

  it("raises the security level for a high risk project", () => {
    const config = adaptQualityConfig({ ...base, risk: "high" });

    expect(config.securityScanLevel).toBe("critical");
    expect(config.requireComplianceMatrix).toBe(true);
    expect(config.slaInitialReviewHours).toBe(4);
  });

  it("lowers the compliance requirement for a low risk project", () => {
    const config = adaptQualityConfig({ ...base, risk: "low" });

    expect(config.securityScanLevel).toBe("high");
    expect(config.requireComplianceMatrix).toBe(false);
  });

  it("adapts the review and SLA rules to the team size", () => {
    expect(adaptQualityConfig({ ...base, team: "solo" })).toMatchObject({
      requiredPRReviews: 0,
      slaInitialReviewHours: 168,
    });
    expect(adaptQualityConfig({ ...base, team: "large-org" })).toMatchObject({
      requiredPRReviews: 2,
      slaInitialReviewHours: 4,
    });
  });
});

describe("profile output", () => {
  beforeEach(() => {
    workspace = mkdtempSync(join(tmpdir(), "jf-profile-out-"));
    vi.spyOn(process, "cwd").mockReturnValue(workspace);
  });

  afterEach(() => {
    rmSync(workspace, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("renders every deployment and team variant", async () => {
    const variants: ProjectProfile[] = [
      {
        size: "small",
        risk: "low",
        deployment: "serverless",
        team: "solo",
        evidence: { serverlessPlatform: "vercel" },
      },
      {
        size: "large",
        risk: "high",
        deployment: "edge",
        team: "large-org",
        evidence: { edgePlatform: "cloudflare", riskKeywordCounts: { high: 2, medium: 1, low: 0 } },
      },
      {
        size: "medium",
        risk: "medium",
        deployment: "on-prem",
        team: "small",
        evidence: {},
      },
    ];

    for (const variant of variants) {
      await writeProjectProfile(variant);
      const markdown = readFileSync(join(workspace, "docs", "PROJECT_PROFILE.md"), "utf-8");
      expect(markdown).toContain(variant.deployment.toUpperCase());
      expect(markdown).toContain(variant.team.toUpperCase());
    }
  });

  it("writes the profile markdown", async () => {
    const profile: ProjectProfile = {
      size: "medium",
      risk: "high",
      deployment: "cloud",
      team: "small",
      evidence: { loc: 1000, fileCount: 10, testCount: 5, dependencyCount: 3 },
    };

    await writeProjectProfile(profile);

    const markdown = readFileSync(join(workspace, "docs", "PROJECT_PROFILE.md"), "utf-8");
    expect(markdown).toContain("# Project Profile");
    expect(markdown).toContain("**MEDIUM**");
    expect(markdown).toContain("**HIGH**");
    expect(markdown).toContain("Max Function Lines");
  });
});

describe("profile override", () => {
  beforeEach(() => {
    workspace = mkdtempSync(join(tmpdir(), "jf-profile-override-"));
  });

  afterEach(() => {
    rmSync(workspace, { recursive: true, force: true });
  });

  it("returns null when no override exists", async () => {
    expect(await loadOverride(workspace)).toBeNull();
  });

  it("reads a front matter override", async () => {
    mkdirSync(join(workspace, "docs"), { recursive: true });
    writeFileSync(
      join(workspace, "docs", "PROJECT_PROFILE_OVERRIDE.md"),
      "---\nsize: large\nrisk: high\n---\n",
      "utf-8",
    );

    const override = await loadOverride(workspace);

    expect(override).toEqual({ size: "large", risk: "high" });
  });

  it("reads a plain key value override", async () => {
    mkdirSync(join(workspace, "docs"), { recursive: true });
    writeFileSync(
      join(workspace, "docs", "PROJECT_PROFILE_OVERRIDE.md"),
      "size: medium\nteam: solo\n",
      "utf-8",
    );

    const override = await loadOverride(workspace);

    expect(override).toEqual({ size: "medium", team: "solo" });
  });
});
