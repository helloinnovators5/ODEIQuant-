import { describe, expect, it } from "vitest";
import { createPostgresConfigurationRegistry } from "./postgres-configuration.mjs";

describe("PostgreSQL configuration metadata adapter", () => {
  it("returns allowlisted metadata and opaque secret references only", async () => {
    const registry = createPostgresConfigurationRegistry({
      query: async () => ({
        rows: [
          {
            variable_name: "VERCEL_PROJECT_ID",
            classification: "internal",
            scope: "odeiquant-admin",
            environment: "preview",
            secret_reference: "secret://odei/vercel/project-id",
            sync_state: "synced",
            last_synced_at: new Date("2026-12-04T00:00:00.000Z"),
            secret_value: "must-never-be-returned",
          },
        ],
      }),
    });

    const items = await registry.getVariables();
    expect(items).toEqual([
      {
        name: "VERCEL_PROJECT_ID",
        classification: "internal",
        scope: "odeiquant-admin",
        environment: "preview",
        secretReference: "secret://odei/vercel/project-id",
        targets: [],
        syncState: "synced",
        lastSyncedAt: "2026-12-04T00:00:00.000Z",
      },
    ]);
    expect(JSON.stringify(items)).not.toContain("must-never-be-returned");
  });

  it("accepts the same opaque secret URI schemes as the change-request service", async () => {
    for (const [index, secretReference] of [
      "secret://odei/config/api-key",
      "kms://odei/config/api-key",
      "vault://odei/config/api-key",
    ].entries()) {
      const registry = createPostgresConfigurationRegistry({
        query: async () => ({
          rows: [
            {
              variable_name: `API_KEY_${index}`,
              classification: "secret",
              scope: "test",
              environment: "development",
              secret_reference: secretReference,
              sync_state: "not-synced",
            },
          ],
        }),
      });
      const [item] = await registry.getVariables();
      expect(item.secretReference).toBe(secretReference);
    }
  });

  it("returns an empty inventory when no environment metadata exists", async () => {
    const registry = createPostgresConfigurationRegistry({ query: async () => ({ rows: [] }) });
    await expect(registry.getVariables()).resolves.toEqual([]);
  });

  it("fails closed on malformed metadata or database errors", async () => {
    const invalid = createPostgresConfigurationRegistry({
      query: async () => ({
        rows: [
          {
            variable_name: "invalid-name",
            classification: "secret",
            scope: "production",
            environment: "production",
            secret_reference: "secret://opaque",
            sync_state: "synced",
          },
        ],
      }),
    });
    await expect(invalid.getVariables()).rejects.toThrow("Authoritative environment metadata read failed.");

    const plaintextReference = createPostgresConfigurationRegistry({
      query: async () => ({
        rows: [
          {
            variable_name: "DATABASE_PASSWORD",
            classification: "secret",
            scope: "production",
            environment: "production",
            secret_reference: "plaintext-password-value",
            sync_state: "synced",
          },
        ],
      }),
    });
    await expect(plaintextReference.getVariables()).rejects.toThrow(
      "Authoritative environment metadata read failed.",
    );

    const unavailable = createPostgresConfigurationRegistry({
      query: async () => {
        throw new Error("database credentials leaked");
      },
    });
    await expect(unavailable.getVariables()).rejects.toThrow(
      "Authoritative environment metadata read failed.",
    );
  });

  it("requires a query-capable PostgreSQL pool", () => {
    expect(() => createPostgresConfigurationRegistry(null)).toThrow("query()");
  });
});
