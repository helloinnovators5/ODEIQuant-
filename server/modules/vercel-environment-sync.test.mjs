import { describe, expect, it, vi } from "vitest";
import { createVercelEnvironmentSyncWorker } from "./vercel-environment-sync.mjs";

const ids = {
  requestId: "00000000-0000-4000-8000-000000000301",
  executionId: "00000000-0000-4000-8000-000000000302",
};
const request = {
  id: ids.requestId,
  state: "executing",
  operation: "environment_variable.sync",
  requesterId: "admin-requester",
  approverId: "admin-approver",
  approval: {
    scope: "admin:configuration:sync",
    approvedAtMs: 1_000,
    expiresAtMs: 10_000,
  },
  target: { projectId: "odei-preview", environment: "preview" },
  variables: [
    {
      variableName: "MARKET_DATA_KEY",
      classification: "secret",
      secretReference: "secret://odei/market-data",
    },
    {
      variableName: "PUBLIC_API_ORIGIN",
      classification: "public",
      secretReference: "vault://odei/public-origin",
    },
  ],
};
const claim = { status: "claimed", executionId: ids.executionId, request };

function setup(overrides = {}) {
  const requestStore = {
    listApprovedSyncRequestIds: vi.fn(async () => []),
    claimApprovedSyncRequest: vi.fn(async () => claim),
    renewSyncRequestLease: vi.fn(async () => ({ status: "renewed" })),
    completeSyncRequest: vi.fn(async () => ({ state: "completed" })),
    failSyncRequest: vi.fn(async () => ({ state: "failed" })),
  };
  const secretResolver = {
    resolve: vi.fn(async (reference) =>
      reference.includes("market-data") ? "private-market-secret" : "https://api.example.test",
    ),
  };
  const vercelClient = {
    upsertEnvironmentVariable: vi.fn(async ({ key }) => ({ id: `vercel-${key}` })),
  };
  const audit = vi.fn(async () => {});
  const worker = createVercelEnvironmentSyncWorker({
    requestStore,
    secretResolver,
    vercelClient,
    allowedProjectIds: ["odei-preview"],
    audit,
    clock: () => 2_000,
    ...overrides,
  });
  return { worker, requestStore, secretResolver, vercelClient, audit };
}

describe("MAC approved Vercel environment sync worker", () => {
  it("processes a bounded batch of approved request IDs in order and isolates per-request failures", async () => {
    const dependencies = setup();
    dependencies.requestStore.listApprovedSyncRequestIds.mockResolvedValue([
      ids.requestId,
      "00000000-0000-4000-8000-000000000303",
    ]);
    dependencies.requestStore.claimApprovedSyncRequest
      .mockResolvedValueOnce({ status: "not_claimed" })
      .mockRejectedValueOnce(new Error("database details must not escape"));
    const result = await dependencies.worker.runBatch({
      workerId: "odei-sync-worker",
      limit: 2,
      nowMs: 2_000,
    });
    expect(dependencies.requestStore.listApprovedSyncRequestIds).toHaveBeenCalledWith({
      limit: 2,
      nowMs: 2_000,
      allowedProjectIds: ["odei-preview"],
    });
    expect(result).toEqual({
      status: "completed",
      polled: 2,
      results: [
        { requestId: ids.requestId, status: "not_claimed" },
        {
          requestId: "00000000-0000-4000-8000-000000000303",
          status: "error",
          errorCode: "worker_execution_error",
        },
      ],
    });
    expect(JSON.stringify(result)).not.toContain("database details");
  });

  it("rejects invalid batch bounds and unsafe polled IDs before executing", async () => {
    const dependencies = setup();
    await expect(
      dependencies.worker.runBatch({ workerId: "odei-sync-worker", limit: 101 }),
    ).rejects.toThrow(/batch limit/);
    dependencies.requestStore.listApprovedSyncRequestIds.mockResolvedValue(["not-a-uuid"]);
    await expect(
      dependencies.worker.runBatch({ workerId: "odei-sync-worker" }),
    ).rejects.toThrow(/UUID/);
    expect(dependencies.requestStore.claimApprovedSyncRequest).not.toHaveBeenCalled();
  });

  it("resolves opaque references server-side and applies only approved preview variables", async () => {
    const dependencies = setup();
    const result = await dependencies.worker.execute({
      requestId: ids.requestId,
      workerId: "odei-sync-worker",
    });
    expect(result.status).toBe("completed");
    expect(dependencies.secretResolver.resolve).toHaveBeenCalledTimes(2);
    expect(dependencies.requestStore.renewSyncRequestLease).toHaveBeenCalledTimes(4);
    expect(dependencies.vercelClient.upsertEnvironmentVariable).toHaveBeenNthCalledWith(1, {
      projectId: "odei-preview",
      environment: "preview",
      key: "MARKET_DATA_KEY",
      value: "private-market-secret",
      type: "encrypted",
    });
    expect(dependencies.vercelClient.upsertEnvironmentVariable).toHaveBeenNthCalledWith(2, {
      projectId: "odei-preview",
      environment: "preview",
      key: "PUBLIC_API_ORIGIN",
      value: "https://api.example.test",
      type: "plain",
    });
    expect(dependencies.requestStore.completeSyncRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: ids.requestId,
        executionId: ids.executionId,
        results: [
          {
            variableName: "MARKET_DATA_KEY",
            vercelVariableId: "vercel-MARKET_DATA_KEY",
            classification: "secret",
          },
          {
            variableName: "PUBLIC_API_ORIGIN",
            vercelVariableId: "vercel-PUBLIC_API_ORIGIN",
            classification: "public",
          },
        ],
      }),
    );
    expect(JSON.stringify(result)).not.toContain("private-market-secret");
    expect(JSON.stringify(dependencies.audit.mock.calls)).not.toContain("private-market-secret");
  });

  it("stops before secret resolution or provider mutation when its execution lease is lost", async () => {
    const dependencies = setup();
    dependencies.requestStore.renewSyncRequestLease.mockResolvedValue({ status: "lease_lost" });

    const result = await dependencies.worker.execute({
      requestId: ids.requestId,
      workerId: "odei-sync-worker",
    });

    expect(result).toMatchObject({ status: "failed", errorCode: "vercel_environment_sync_failed" });
    expect(dependencies.requestStore.renewSyncRequestLease).toHaveBeenCalledTimes(1);
    expect(dependencies.secretResolver.resolve).not.toHaveBeenCalled();
    expect(dependencies.vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
  });

  it("does not execute a request that could not be atomically claimed", async () => {
    const dependencies = setup();
    dependencies.requestStore.claimApprovedSyncRequest.mockResolvedValue({ status: "already_claimed" });
    expect(
      (await dependencies.worker.execute({ requestId: ids.requestId, workerId: "odei-sync-worker" })).status,
    ).toBe("not_claimed");
    expect(dependencies.secretResolver.resolve).not.toHaveBeenCalled();
    expect(dependencies.vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
  });

  it("fails closed for unallowlisted projects and production targets", async () => {
    for (const target of [
      { projectId: "other-project", environment: "preview" },
      { projectId: "odei-preview", environment: "production" },
    ]) {
      const dependencies = setup();
      dependencies.requestStore.claimApprovedSyncRequest.mockResolvedValue({
        ...claim,
        request: { ...request, target },
      });
      expect(
        (await dependencies.worker.execute({ requestId: ids.requestId, workerId: "odei-sync-worker" }))
          .status,
      ).toBe("failed");
      expect(dependencies.secretResolver.resolve).not.toHaveBeenCalled();
      expect(dependencies.vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
      expect(dependencies.requestStore.failSyncRequest).toHaveBeenCalled();
    }
  });

  it("requires unexpired independent approval with the exact sync scope", async () => {
    for (const approval of [
      { ...request.approval, expiresAtMs: 1_999 },
      { ...request.approval, scope: "admin:configuration:read" },
    ]) {
      const dependencies = setup();
      dependencies.requestStore.claimApprovedSyncRequest.mockResolvedValue({
        ...claim,
        request: { ...request, approval },
      });
      expect(
        (await dependencies.worker.execute({ requestId: ids.requestId, workerId: "odei-sync-worker" }))
          .status,
      ).toBe("failed");
      expect(dependencies.vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
    }
    const sameActor = setup();
    sameActor.requestStore.claimApprovedSyncRequest.mockResolvedValue({
      ...claim,
      request: { ...request, approverId: request.requesterId },
    });
    expect(
      (await sameActor.worker.execute({ requestId: ids.requestId, workerId: "odei-sync-worker" })).status,
    ).toBe("failed");
  });

  it("rejects duplicate, invalid or excessive variable metadata before resolving secrets", async () => {
    const invalid = [
      [request.variables[0], request.variables[0]],
      [{ ...request.variables[0], variableName: "VITE_SECRET" }],
      [{ ...request.variables[0], secretReference: "secret://invalid value" }],
    ];
    for (const variables of invalid) {
      const dependencies = setup();
      dependencies.requestStore.claimApprovedSyncRequest.mockResolvedValue({
        ...claim,
        request: { ...request, variables },
      });
      expect(
        (await dependencies.worker.execute({ requestId: ids.requestId, workerId: "odei-sync-worker" }))
          .status,
      ).toBe("failed");
      expect(dependencies.secretResolver.resolve).not.toHaveBeenCalled();
    }
  });

  it("resolves every secret before applying any Vercel mutation", async () => {
    const dependencies = setup();
    dependencies.secretResolver.resolve.mockImplementation(async (reference) => {
      if (reference.includes("public-origin")) throw new Error("secret resolver unavailable");
      return "private-market-secret";
    });

    const result = await dependencies.worker.execute({
      requestId: ids.requestId,
      workerId: "odei-sync-worker",
    });

    expect(result).toMatchObject({ status: "failed", errorCode: "vercel_environment_sync_failed" });
    expect(dependencies.secretResolver.resolve).toHaveBeenCalledTimes(2);
    expect(dependencies.vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
    expect(dependencies.requestStore.failSyncRequest).toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain("secret resolver unavailable");
  });

  it("stops before provider mutation when approval expires during secret resolution", async () => {
    const clock = vi
      .fn()
      .mockReturnValueOnce(2_000)
      .mockReturnValueOnce(2_000)
      .mockReturnValueOnce(10_000)
      .mockReturnValue(10_000);
    const dependencies = setup({ clock });

    const result = await dependencies.worker.execute({
      requestId: ids.requestId,
      workerId: "odei-sync-worker",
    });

    expect(result).toMatchObject({
      status: "failed",
      errorCode: "vercel_environment_sync_failed",
      reconciliationRequired: false,
    });
    expect(dependencies.secretResolver.resolve).toHaveBeenCalledTimes(1);
    expect(dependencies.vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
    expect(dependencies.requestStore.failSyncRequest).toHaveBeenCalledTimes(1);
  });

  it("keeps a durably completed sync successful when the completion audit sink is unavailable", async () => {
    const dependencies = setup();
    dependencies.audit
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("audit database unavailable"));

    const result = await dependencies.worker.execute({
      requestId: ids.requestId,
      workerId: "odei-sync-worker",
    });

    expect(result).toMatchObject({ status: "completed", requestId: ids.requestId });
    expect(dependencies.requestStore.completeSyncRequest).toHaveBeenCalledTimes(1);
    expect(dependencies.requestStore.failSyncRequest).not.toHaveBeenCalled();
    expect(dependencies.vercelClient.upsertEnvironmentVariable).toHaveBeenCalledTimes(2);
  });

  it("records a failed state after resolver or provider failure without exposing details", async () => {
    const dependencies = setup();
    dependencies.secretResolver.resolve.mockRejectedValue(new Error("secret backend credential leak"));
    const result = await dependencies.worker.execute({
      requestId: ids.requestId,
      workerId: "odei-sync-worker",
    });
    expect(result).toMatchObject({ status: "failed", errorCode: "vercel_environment_sync_failed" });
    expect(JSON.stringify(result)).not.toContain("credential leak");
    expect(dependencies.requestStore.failSyncRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: ids.requestId,
        executionId: ids.executionId,
        errorCode: "vercel_environment_sync_failed",
      }),
    );
  });

  it("rejects accessor-backed variable array entries without executing getters", async () => {
    const dependencies = setup();
    let getterCalled = false;
    const variables = [...request.variables];
    Object.defineProperty(variables, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("variable getter executed");
      },
    });
    dependencies.requestStore.claimApprovedSyncRequest.mockResolvedValue({
      ...claim,
      request: { ...request, variables },
    });
    expect(
      (await dependencies.worker.execute({ requestId: ids.requestId, workerId: "odei-sync-worker" })).status,
    ).toBe("failed");
    expect(getterCalled).toBe(false);
    expect(dependencies.secretResolver.resolve).not.toHaveBeenCalled();
  });

  it("rejects sparse, accessor-backed and custom-property project allowlists without invoking getters", () => {
    expect(() => setup({ allowedProjectIds: new Array(1) })).toThrow(/dense array/);

    let getterCalled = false;
    const accessorAllowlist = [];
    Object.defineProperty(accessorAllowlist, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "odei-preview";
      },
    });
    accessorAllowlist.length = 1;
    expect(() => setup({ allowedProjectIds: accessorAllowlist })).toThrow(/accessors/);
    expect(getterCalled).toBe(false);

    const customPropertyAllowlist = ["odei-preview"];
    customPropertyAllowlist.extra = "unexpected";
    expect(() => setup({ allowedProjectIds: customPropertyAllowlist })).toThrow(/custom properties/);
  });

  it("rejects duplicate project IDs in the Vercel project allowlist", () => {
    expect(() => setup({ allowedProjectIds: ["odei-preview", "odei-preview"] })).toThrow(/duplicate/);
  });

  it("rejects unsafe worker identity and malformed request ID before claiming", async () => {
    const dependencies = setup();
    await expect(dependencies.worker.execute({ requestId: "bad", workerId: "worker" })).rejects.toThrow(
      /UUID/,
    );
    await expect(dependencies.worker.execute({ requestId: ids.requestId, workerId: "x" })).rejects.toThrow(
      /worker identity/,
    );
    expect(dependencies.requestStore.claimApprovedSyncRequest).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed variable arrays and request records without executing getters", async () => {
    const dependencies = setup();
    const unsafe = { ...request };
    Object.defineProperty(unsafe, "requesterId", {
      enumerable: true,
      get() {
        throw new Error("getter executed");
      },
    });
    dependencies.requestStore.claimApprovedSyncRequest.mockResolvedValue({
      ...claim,
      request: unsafe,
    });
    expect(
      (await dependencies.worker.execute({ requestId: ids.requestId, workerId: "odei-sync-worker" })).status,
    ).toBe("failed");
    expect(dependencies.vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
  });

  it("records already-applied variables and requires reconciliation after a later provider failure", async () => {
    const dependencies = setup();
    dependencies.vercelClient.upsertEnvironmentVariable
      .mockResolvedValueOnce({ id: "vercel-MARKET_DATA_KEY" })
      .mockRejectedValueOnce(new Error("provider response contains sensitive details"));

    const result = await dependencies.worker.execute({
      requestId: ids.requestId,
      workerId: "odei-sync-worker",
    });

    expect(result).toMatchObject({
      status: "partial",
      requestId: ids.requestId,
      executionId: ids.executionId,
      errorCode: "vercel_environment_sync_failed",
      appliedVariableNames: ["MARKET_DATA_KEY"],
      reconciliationRequired: true,
    });
    expect(dependencies.requestStore.failSyncRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: ids.requestId,
        executionId: ids.executionId,
        reconciliationRequired: true,
        appliedResults: [
          {
            variableName: "MARKET_DATA_KEY",
            vercelVariableId: "vercel-MARKET_DATA_KEY",
            classification: "secret",
          },
        ],
      }),
    );
    expect(JSON.stringify(result)).not.toContain("private-market-secret");
    expect(JSON.stringify(dependencies.requestStore.failSyncRequest.mock.calls)).not.toContain(
      "private-market-secret",
    );
    expect(JSON.stringify(result)).not.toContain("sensitive details");
  });
});
