const DEPLOYMENT_ENVIRONMENTS = new Set(["development", "preview", "production"]);

/**
 * Return a truthful, non-secret deployment label for the shell.
 * A production build without an explicit deployment label is unverified; it
 * must never silently present itself as a development environment.
 */
export function getDeploymentEnvironmentLabel(
  configuredEnvironment: unknown,
  isDevelopmentBuild: boolean,
): string {
  if (typeof configuredEnvironment === "string") {
    const normalized = configuredEnvironment.trim().toLowerCase();
    if (DEPLOYMENT_ENVIRONMENTS.has(normalized)) return normalized.toUpperCase();
  }
  return isDevelopmentBuild ? "DEVELOPMENT" : "UNVERIFIED";
}
