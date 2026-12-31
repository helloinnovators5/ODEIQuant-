import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api";

vi.mock("./api", () => ({
  apiRequest: vi.fn(),
}));

import {
  getAdminModules,
  getAdminPermissions,
  createNotice,
  publishNotice,
  getAdminWorkspaces,
  getPlatformHealth,
  getEnvironmentVariableMetadata,
  getDemoDataSnapshot,
  getChangeRequests,
  requestDemoDataOperation,
  requestConfigurationVariableChange,
  requestVercelConfigurationSync,
} from "./adminApi";

const mockedApiRequest = vi.mocked(apiRequest);

beforeEach(() => {
  mockedApiRequest.mockReset();
});

describe("administrative API contract client", () => {
  it("separates healthy process liveness from platform readiness", async () => {
    mockedApiRequest
      .mockResolvedValueOnce({ status: "ok" } as never)
      .mockResolvedValueOnce({ status: "ready" } as never);

    await expect(getPlatformHealth()).resolves.toEqual({
      health: "healthy",
      readiness: "ready",
    });
    expect(mockedApiRequest).toHaveBeenNthCalledWith(1, "/v1/health");
    expect(mockedApiRequest).toHaveBeenNthCalledWith(2, "/v1/ready");
  });

  it("reports a live but not-ready service when readiness returns HTTP 503", async () => {
    mockedApiRequest
      .mockResolvedValueOnce({ status: "ok" } as never)
      .mockRejectedValueOnce(Object.assign(new Error("not ready"), { status: 503 }));

    await expect(getPlatformHealth()).resolves.toEqual({
      health: "healthy",
      readiness: "not-ready",
    });
  });

  it("starts both probes together but does not claim readiness when liveness is unavailable", async () => {
    mockedApiRequest
      .mockRejectedValueOnce(Object.assign(new Error("API unavailable"), { status: 503 }))
      .mockResolvedValueOnce({ status: "ready" } as never);

    await expect(getPlatformHealth()).resolves.toEqual({
      health: "unavailable",
      readiness: "unavailable",
    });
    expect(mockedApiRequest).toHaveBeenNthCalledWith(1, "/v1/health");
    expect(mockedApiRequest).toHaveBeenNthCalledWith(2, "/v1/ready");
  });

  it("issues liveness and readiness probes concurrently", async () => {
    let resolveHealth: ((value: { status: string }) => void) | undefined;
    let resolveReadiness: ((value: { status: string }) => void) | undefined;
    mockedApiRequest.mockImplementation(
      (path) =>
        new Promise((resolve) => {
          if (path === "/v1/health") resolveHealth = resolve as (value: { status: string }) => void;
          if (path === "/v1/ready") resolveReadiness = resolve as (value: { status: string }) => void;
        }) as never,
    );

    const result = getPlatformHealth();
    expect(mockedApiRequest).toHaveBeenCalledTimes(2);
    expect(mockedApiRequest).toHaveBeenNthCalledWith(1, "/v1/health");
    expect(mockedApiRequest).toHaveBeenNthCalledWith(2, "/v1/ready");

    resolveHealth?.({ status: "ok" });
    resolveReadiness?.({ status: "ready" });
    await expect(result).resolves.toEqual({ health: "healthy", readiness: "ready" });
  });

  it("reads authoritative role grants from the admin permission endpoint", async () => {
    mockedApiRequest.mockResolvedValueOnce({
      permissionKeys: ["admin:read", "admin:configuration:read"],
    } as never);

    await expect(getAdminPermissions()).resolves.toEqual({
      permissionKeys: ["admin:read", "admin:configuration:read"],
    });
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/admin/permissions");
  });

  it("encodes module filters as query parameters", () => {
    getAdminModules({ status: "Blocked", q: "risk & controls" });

    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/admin/modules?status=Blocked&q=risk+%26+controls");
  });

  it("requests the next workspace page with the server-issued cursor", () => {
    const cursor = "00000000-0000-4000-8000-000000000099";
    getAdminWorkspaces(cursor);
    expect(mockedApiRequest).toHaveBeenCalledWith(`/v1/auth/workspaces?cursor=${cursor}`);
  });

  it("reads configuration metadata through the dedicated MAC endpoint", () => {
    getEnvironmentVariableMetadata();
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/admin/configuration/variables");
  });

  it("reads synthetic dataset state through the dedicated Demo Data endpoint", () => {
    getDemoDataSnapshot();
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/admin/demo-data");
  });

  it("reads the bounded change-request approval queue", () => {
    getChangeRequests("awaiting-approval");
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/admin/change-requests?state=awaiting-approval");
  });

  it("sends only secret references when requesting Vercel sync", () => {
    requestVercelConfigurationSync(
      {
        targetId: "preview-project",
        environment: "preview",
        variableReferences: ["secret://odei/market-data-key"],
        changeReason: "Rotate the preview market data credential",
      },
      "idempotency-key-123456",
    );

    const [path, init] = mockedApiRequest.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/v1/admin/configuration/sync-requests");
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("idempotency-key-123456");
    expect(JSON.parse(String(init.body))).toEqual({
      targetId: "preview-project",
      environment: "preview",
      variableReferences: ["secret://odei/market-data-key"],
      changeReason: "Rotate the preview market data credential",
    });
    expect(String(init.body)).not.toMatch(/plaintext|secretValue|password/i);
  });

  it("sends only opaque secret references when requesting a MAC metadata change", () => {
    requestConfigurationVariableChange(
      {
        variableName: "API_ENDPOINT",
        classification: "confidential",
        scope: "admin-api",
        environment: "preview",
        secretReference: "secret://odei/preview/api-endpoint",
        changeReason: "Register the approved preview API endpoint reference.",
      },
      "configuration-variable-key-123",
    );

    const [path, init] = mockedApiRequest.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/v1/admin/configuration/variable-requests");
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("configuration-variable-key-123");
    expect(JSON.parse(String(init.body))).toEqual({
      variableName: "API_ENDPOINT",
      classification: "confidential",
      scope: "admin-api",
      environment: "preview",
      secretReference: "secret://odei/preview/api-endpoint",
      changeReason: "Register the approved preview API endpoint reference.",
    });
    expect(String(init.body)).not.toMatch(/plaintext|secretValue|password/i);
  });

  it("rejects short idempotency keys before making a request", () => {
    expect(() =>
      requestDemoDataOperation(
        {
          action: "hide",
          scopeId: "isolated-demo",
          datasetId: "00000000-0000-4000-8000-000000000071",
          changeReason: "Hide the isolated demonstration dataset",
        },
        "too-short",
      ),
    ).toThrow(/idempotency key/i);

    expect(mockedApiRequest).not.toHaveBeenCalled();
  });

  it("sends scoped demo-data lifecycle operations with idempotency", () => {
    requestDemoDataOperation(
      {
        action: "remove",
        scopeId: "isolated-demo",
        datasetId: "synthetic-set-01",
        confirmation: "REMOVE synthetic-set-01",
        changeReason: "Remove obsolete synthetic test data",
      },
      "demo-remove-operation-123",
    );

    const [path, init] = mockedApiRequest.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/v1/admin/demo-data/operations");
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("demo-remove-operation-123");
    expect(JSON.parse(String(init.body))).toMatchObject({
      action: "remove",
      scopeId: "isolated-demo",
      datasetId: "synthetic-set-01",
    });
  });

  it("requires an auditable reason and exact confirmation before demo removal", () => {
    expect(() =>
      requestDemoDataOperation(
        {
          action: "remove",
          scopeId: "isolated-demo",
          datasetId: "synthetic-set-01",
          confirmation: "yes",
          changeReason: "Remove obsolete synthetic test data",
        },
        "demo-remove-operation-456",
      ),
    ).toThrow(/exact confirmation/i);

    expect(() =>
      requestDemoDataOperation(
        {
          action: "hide",
          scopeId: "isolated-demo",
          datasetId: "00000000-0000-4000-8000-000000000071",
          changeReason: "short",
        },
        "demo-hide-operation-456",
      ),
    ).toThrow(/change reason/i);

    expect(mockedApiRequest).not.toHaveBeenCalled();
  });
});

describe("administrative API validation boundaries", () => {
  it("rejects short sync reasons before network access", () => {
    expect(() =>
      requestVercelConfigurationSync(
        {
          targetId: "preview-project",
          environment: "preview",
          variableReferences: ["vault://odei/preview/API_TOKEN"],
          changeReason: "short",
        },
        "valid-idempotency-key-12345",
      ),
    ).toThrow(/change reason/i);
    expect(mockedApiRequest).not.toHaveBeenCalled();
  });

  it("rejects overlong idempotency keys before network access", () => {
    expect(() =>
      requestVercelConfigurationSync(
        {
          targetId: "preview-project",
          environment: "preview",
          variableReferences: ["vault://odei/preview/API_TOKEN"],
          changeReason: "Rotate the preview API credential",
        },
        "x".repeat(129),
      ),
    ).toThrow(/idempotency key/i);
    expect(mockedApiRequest).not.toHaveBeenCalled();
  });

  it("rejects dataset removal unless the exact dataset-specific phrase is supplied", () => {
    expect(() =>
      requestDemoDataOperation(
        {
          action: "remove",
          scopeId: "isolated-demo",
          datasetId: "synthetic-set-01",
          confirmation: "REMOVE synthetic-set-02",
          changeReason: "Remove obsolete synthetic test data",
        },
        "demo-remove-operation-789",
      ),
    ).toThrow(/exact confirmation/i);
    expect(mockedApiRequest).not.toHaveBeenCalled();
  });
});

describe("Notice Board authoring API", () => {
  it("validates notice content before making an authenticated request", () => {
    expect(() => createNotice({ title: " ", body: "A message" })).toThrow(/title/i);
    expect(() => createNotice({ title: "A title", body: "" })).toThrow(/body/i);
    expect(() =>
      createNotice({
        title: "A title",
        body: "A message",
        publishAt: "2026-12-29T00:00:00.000Z",
        expiresAt: "2026-12-28T00:00:00.000Z",
      }),
    ).toThrow(/expiry/i);
    expect(mockedApiRequest).not.toHaveBeenCalled();
  });

  it("creates and publishes notices through the scoped admin endpoints", () => {
    createNotice({
      title: "Maintenance",
      body: "The workspace will be read-only.",
      category: "operations",
      pinned: true,
      requiresAcknowledgement: true,
    });
    expect(mockedApiRequest).toHaveBeenNthCalledWith(
      1,
      "/v1/admin/notices",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          title: "Maintenance",
          body: "The workspace will be read-only.",
          category: "operations",
          pinned: true,
          requiresAcknowledgement: true,
        }),
      }),
    );
    publishNotice("00000000-0000-4000-8000-000000000011");
    expect(mockedApiRequest).toHaveBeenNthCalledWith(
      2,
      "/v1/admin/notices/00000000-0000-4000-8000-000000000011/publish",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("rejects malformed notice identifiers before publication", () => {
    expect(() => publishNotice("../not-a-uuid")).toThrow(/identifier/i);
    expect(mockedApiRequest).not.toHaveBeenCalled();
  });
});
