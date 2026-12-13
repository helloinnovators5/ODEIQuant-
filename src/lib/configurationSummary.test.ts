import { describe, expect, it } from "vitest";
import type { ChangeRequestSummary, EnvironmentVariableMetadata } from "./adminApi";
import { summarizeConfiguration } from "./configurationSummary";

describe("MAC configuration summary", () => {
  it("keeps unavailable sources distinct from empty inventories", () => {
    expect(summarizeConfiguration(null, null)).toEqual({
      variableCount: null,
      targetCount: null,
      pendingApprovals: null,
      latestSyncAt: null,
    });
    expect(summarizeConfiguration([], [])).toEqual({
      variableCount: 0,
      targetCount: 0,
      pendingApprovals: 0,
      latestSyncAt: null,
    });
  });

  it("counts unique Vercel targets and awaiting decisions, and finds the latest valid sync timestamp", () => {
    const variables = [
      { name: "A", targets: ["project-a", "project-b"], lastSyncedAt: "2026-12-10T08:00:00.000Z" },
      { name: "B", targets: ["project-b"], lastSyncedAt: "2026-12-11T09:00:00.000Z" },
      { name: "C", targets: [], lastSyncedAt: "not-a-date" },
    ] as EnvironmentVariableMetadata[];
    const requests = [
      { state: "awaiting-approval" },
      { state: "approved" },
      { state: "awaiting-approval" },
    ] as ChangeRequestSummary[];

    expect(summarizeConfiguration(variables, requests)).toEqual({
      variableCount: 3,
      targetCount: 2,
      pendingApprovals: 2,
      latestSyncAt: "2026-12-11T09:00:00.000Z",
    });
  });
});
