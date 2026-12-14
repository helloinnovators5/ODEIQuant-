const DEPLOYMENT_ENVIRONMENTS = new Set(["development", "preview", "production"]);

/**
 * Resolve the build-time environment from Vercel's trusted build variable first,
 * then the explicit public VITE_APP_ENV override. Unknown production/preview
 * builds remain unverified rather than being mislabeled as development.
 */
export function resolveDeploymentEnvironment(
  vercelEnvironment: unknown,
  configuredEnvironment: unknown,
  mode: string,
): string {
  for (const candidate of [vercelEnvironment, configuredEnvironment]) {
    if (typeof candidate !== "string") continue;
    const normalized = candidate.trim().toLowerCase();
    if (DEPLOYMENT_ENVIRONMENTS.has(normalized)) return normalized;
  }
  return mode === "development" ? "development" : "unverified";
}

export function getDeploymentEnvironmentLabel(
  configuredEnvironment: unknown,
  isDevelopmentBuild: boolean,
): string {
  return resolveDeploymentEnvironment(
    undefined,
    configuredEnvironment,
    isDevelopmentBuild ? "development" : "production",
  ).toUpperCase();
}
