import type { ChangeRequestSummary, EnvironmentVariableMetadata } from "./adminApi";

export interface ConfigurationSummary {
  variableCount: number | null;
  targetCount: number | null;
  pendingApprovals: number | null;
  latestSyncAt: string | null;
}

/** Derive MAC summary metrics only from returned server metadata and request summaries. */
export function summarizeConfiguration(
  variables: EnvironmentVariableMetadata[] | null,
  requests: ChangeRequestSummary[] | null,
): ConfigurationSummary {
  let latestSyncAt: string | null = null;
  if (variables) {
    let latestTimestamp = Number.NEGATIVE_INFINITY;
    for (const item of variables) {
      if (!item.lastSyncedAt) continue;
      const timestamp = Date.parse(item.lastSyncedAt);
      if (Number.isFinite(timestamp) && timestamp > latestTimestamp) {
        latestTimestamp = timestamp;
        latestSyncAt = item.lastSyncedAt;
      }
    }
  }

  return {
    variableCount: variables === null ? null : variables.length,
    targetCount: variables === null ? null : new Set(variables.flatMap((item) => item.targets)).size,
    pendingApprovals:
      requests === null ? null : requests.filter((item) => item.state === "awaiting-approval").length,
    latestSyncAt,
  };
}
