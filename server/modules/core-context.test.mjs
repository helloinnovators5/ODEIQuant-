import { describe, expect, it, vi } from "vitest";
import {
  appendCoreDomainEvent,
  createCoreDomainEvent,
  createCoreRequestContextForWorkspace,
  createCoreRequestContext,
  dispatchTenantScopedEvent,
  requireCoreRequestContext,
  attachCoreRequestContext,
} from "./core-context.mjs";

const principal = {
  adminUserId: "00000000-0000-4000-8000-000000000001",
  tenantId: "00000000-0000-4000-8000-000000000002",
  workspaceId: "00000000-0000-4000-8000-000000000003",
};
const requestId = "00000000-0000-4000-8000-000000000004";
const principalId = "00000000-0000-4000-8000-000000000001";
const principalTenantId = "00000000-0000-4000-8000-000000000002";
const principalWorkspaceId = "00000000-0000-4000-8000-000000000003";
const aggregateId = "00000000-0000-4000-8000-000000000005";

describe("OQ-01 tenant-bound core context and domain events", () => {
  it("derives immutable tenant context from a verified principal", () => {
    const context = createCoreRequestContext({
      principal,
      requestId,
      now: () => new Date("2026-12-05T00:00:00.000Z"),
    });
    expect(context).toEqual({
      actorId: principal.adminUserId,
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      correlationId: requestId,
      receivedAt: "2026-12-05T00:00:00.000Z",
    });
    expect(Object.isFrozen(context)).toBe(true);
  });

  it("does not accept tenant or workspace identifiers without a verified principal", () => {
    expect(() => createCoreRequestContext({ tenantId: principal.tenantId })).toThrow(/verified principal/);
    expect(() =>
      createCoreRequestContext({
        principal: { ...principal, tenantId: "tenant-from-request" },
      }),
    ).toThrow(/tenantId/);
    expect(() =>
      createCoreRequestContext({
        principal,
        requestId: "not-a-uuid",
      }),
    ).toThrow(/requestId/);
  });

  it("attaches a fresh membership-derived context to every selected-workspace request", async () => {
    const request = {};
    const principal = {
      adminUserId: principalId,
      subject: "verified-oidc-subject",
      selectedWorkspaceId: principalWorkspaceId,
    };
    const resolveTenantWorkspace = vi.fn(async (_principal, workspaceId) => ({
      adminUserId: principalId,
      tenantId: principalTenantId,
      workspaceId,
      membershipId: "00000000-0000-4000-8000-000000000031",
      role: "workspace_admin",
    }));
    const context = await attachCoreRequestContext(request, principal, resolveTenantWorkspace);
    expect(requireCoreRequestContext(request)).toBe(context);
    expect(context.membershipId).toBe("00000000-0000-4000-8000-000000000031");
    expect(resolveTenantWorkspace).toHaveBeenCalledWith(principal, principalWorkspaceId);
  });

  it("normalizes case-insensitive UUIDs returned by the membership resolver", async () => {
    const adminId = "a0000000-0000-4000-8000-000000000001";
    const tenantId = "b0000000-0000-4000-8000-000000000002";
    const workspaceId = "c0000000-0000-4000-8000-000000000003";
    const membershipId = "d0000000-0000-4000-8000-000000000004";
    const uppercasePrincipal = { adminUserId: adminId.toUpperCase() };
    const resolveTenantWorkspace = vi.fn(async (_principal, selectedWorkspaceId) => ({
      adminUserId: adminId.toUpperCase(),
      tenantId: tenantId.toUpperCase(),
      workspaceId: selectedWorkspaceId.toUpperCase(),
      membershipId: membershipId.toUpperCase(),
      role: "workspace_admin",
    }));
    const context = await createCoreRequestContextForWorkspace({
      principal: uppercasePrincipal,
      workspaceId: workspaceId.toUpperCase(),
      resolveTenantWorkspace,
      requestId,
    });
    expect(context).toMatchObject({
      actorId: adminId,
      tenantId,
      workspaceId,
      membershipId,
    });
    expect(resolveTenantWorkspace).toHaveBeenCalledWith({ adminUserId: adminId }, workspaceId);
  });

  it("clears tenant context when no workspace is selected or current membership has been revoked", async () => {
    const request = { coreContext: createCoreRequestContext({ principal, requestId }) };
    await expect(
      attachCoreRequestContext(request, { adminUserId: principal.adminUserId }, vi.fn()),
    ).resolves.toBeNull();
    expect(request.coreContext).toBeNull();
    const selectedPrincipal = {
      adminUserId: principal.adminUserId,
      subject: "verified-oidc-subject",
      selectedWorkspaceId: principal.workspaceId,
    };
    await expect(attachCoreRequestContext(request, selectedPrincipal, async () => null)).resolves.toBeNull();
    expect(request.coreContext).toBeNull();
    expect(() => requireCoreRequestContext(request)).toThrow(
      /database-verified tenant\/workspace request context/,
    );
  });

  it("clears stale request context when membership revalidation fails", async () => {
    const staleContext = createCoreRequestContext({ principal, requestId });
    const request = { coreContext: staleContext };
    const selectedPrincipal = {
      adminUserId: principal.adminUserId,
      subject: "verified-oidc-subject",
      selectedWorkspaceId: principal.workspaceId,
    };
    await expect(
      attachCoreRequestContext(request, selectedPrincipal, async () => {
        throw new Error("membership database unavailable");
      }),
    ).rejects.toThrow("membership database unavailable");
    expect(request.coreContext).toBeNull();
    expect(() => requireCoreRequestContext(request)).toThrow();
  });

  it("exposes only a branded database-derived context to tenant-scoped request handlers", () => {
    const context = createCoreRequestContext({ principal, requestId });
    const request = { coreContext: context };
    expect(requireCoreRequestContext(request)).toBe(context);
    expect(() => requireCoreRequestContext({ coreContext: { ...context } })).toThrow(
      /database-verified tenant\/workspace request context/,
    );
    expect(() => requireCoreRequestContext({})).toThrow(
      /database-verified tenant\/workspace request context/,
    );
  });

  it("creates bounded, versioned, immutable tenant-scoped event envelopes", () => {
    const context = createCoreRequestContext({ principal, requestId });
    const event = createCoreDomainEvent({
      context,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: { symbol: "SOL-USD", quantity: "2.5", metadata: { source: "fixture" } },
      eventId: "00000000-0000-4000-8000-000000000006",
      occurredAt: new Date("2026-12-05T00:00:00.000Z"),
    });
    expect(event.tenantId).toBe(principal.tenantId);
    expect(event.workspaceId).toBe(principal.workspaceId);
    expect(event.version).toBe(1);
    expect(Object.isFrozen(event)).toBe(true);
    expect(Object.isFrozen(event.payload)).toBe(true);
    expect(Object.isFrozen(event.payload.metadata)).toBe(true);
  });

  it("rejects unsafe nested event payloads without invoking accessors", () => {
    const context = createCoreRequestContext({ principal, requestId });
    const base = {
      context,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
    };
    const getter = vi.fn(() => "must not run");
    const accessorPayload = {};
    Object.defineProperty(accessorPayload, "secret", { enumerable: true, get: getter });
    expect(() => createCoreDomainEvent({ ...base, payload: accessorPayload })).toThrow(\n      /data properties only/,\n    );
    expect(getter).not.toHaveBeenCalled();

    const sparse = [];
    sparse.length = 1;
    expect(() => createCoreDomainEvent({ ...base, payload: { values: sparse } })).toThrow(/dense/);
    const decorated = ["safe"];
    decorated.extra = "unsafe";
    expect(() => createCoreDomainEvent({ ...base, payload: { values: decorated } })).toThrow(/extra/);

    const symbolPayload = { value: "safe" };
    symbolPayload[Symbol("hidden")] = "unsafe";
    expect(() => createCoreDomainEvent({ ...base, payload: symbolPayload })).toThrow(/symbol/);
    const hiddenPayload = { value: "safe" };
    Object.defineProperty(hiddenPayload, "hidden", { value: true, enumerable: false });
    expect(() => createCoreDomainEvent({ ...base, payload: hiddenPayload })).toThrow(/data properties only/);
    expect(() => createCoreDomainEvent({ ...base, payload: { amount: Number.NaN } })).toThrow(/finite/);
  });

  it("rejects malformed event metadata, non-plain payloads and oversized payloads", () => {
    const context = createCoreRequestContext({ principal, requestId });
    const base = {
      context,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: { symbol: "SOL-USD" },
    };
    expect(() => createCoreDomainEvent({ ...base, type: "UPPERCASE" })).toThrow(/Event type/);
    expect(() => createCoreDomainEvent({ ...base, version: 0 })).toThrow(/version/);
    expect(() => createCoreDomainEvent({ ...base, payload: new Date() })).toThrow(/plain object/);
    expect(() => createCoreDomainEvent({ ...base, payload: { blob: "x".repeat(65 * 1024) } })).toThrow(
      /64 KiB/,
    );
  });

  it("persists only branded events bound to the verified context", async () => {
    const context = createCoreRequestContext({ principal, requestId });
    const event = createCoreDomainEvent({
      context,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: { symbol: "SOL-USD" },
    });
    const eventStore = { append: vi.fn(async () => ({ status: "created" })) };
    await expect(appendCoreDomainEvent({ context, event, eventStore })).resolves.toEqual({
      status: "created",
    });
    expect(eventStore.append).toHaveBeenCalledWith(event);
    await expect(appendCoreDomainEvent({ context: { ...context }, event, eventStore })).rejects.toThrow(
      /trusted event/,
    );
    await expect(appendCoreDomainEvent({ context, event, eventStore: {} })).rejects.toThrow(
      /event store is required/,
    );
  });

  it("rejects structurally forged contexts and events before handler invocation", async () => {
    const context = createCoreRequestContext({ principal, requestId });
    const event = createCoreDomainEvent({
      context,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: {},
    });
    const handler = vi.fn(async () => "handled");
    const forgedContext = { ...context };
    const forgedEvent = { ...event };
    expect(() =>
      createCoreDomainEvent({
        context: forgedContext,
        type: "portfolio.position.updated",
        aggregateType: "Portfolio",
        aggregateId,
        payload: {},
      }),
    ).toThrow(/validated core request context/);
    await expect(dispatchTenantScopedEvent({ context: forgedContext, event, handler })).rejects.toThrow(
      /Cross-tenant/,
    );
    await expect(dispatchTenantScopedEvent({ context, event: forgedEvent, handler })).rejects.toThrow(
      /Cross-tenant/,
    );
    expect(handler).not.toHaveBeenCalled();
  });

  it("creates branded core context only after database membership resolution", async () => {
    const resolveTenantWorkspace = vi.fn(async (_principal, selectedWorkspaceId) => ({
      adminUserId: principal.adminUserId,
      tenantId: principal.tenantId,
      workspaceId: selectedWorkspaceId,
      membershipId: "00000000-0000-4000-8000-000000000006",
      role: "workspace_admin",
    }));
    const context = await createCoreRequestContextForWorkspace({
      principal: { adminUserId: principal.adminUserId },
      workspaceId: principal.workspaceId,
      resolveTenantWorkspace,
      requestId,
    });
    expect(context.tenantId).toBe(principal.tenantId);
    expect(context.workspaceId).toBe(principal.workspaceId);
    expect(context.membershipId).toBe("00000000-0000-4000-8000-000000000006");
    expect(context.role).toBe("workspace_admin");
    expect(Object.isFrozen(context)).toBe(true);
    const event = createCoreDomainEvent({
      context,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: {},
    });
    expect(event.membershipId).toBe(context.membershipId);
    await expect(
      dispatchTenantScopedEvent({
        context,
        event,
        handler: async () => "authorized",
      }),
    ).resolves.toBe("authorized");
    expect(resolveTenantWorkspace).toHaveBeenCalledWith(
      { adminUserId: principal.adminUserId },
      principal.workspaceId,
    );
  });

  it("rejects event dispatch across distinct memberships in the same workspace", async () => {
    const resolve = (membershipId) => async () => ({
      adminUserId: principal.adminUserId,
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      membershipId,
      role: "workspace_admin",
    });
    const firstContext = await createCoreRequestContextForWorkspace({
      principal: { adminUserId: principal.adminUserId },
      workspaceId: principal.workspaceId,
      resolveTenantWorkspace: resolve("00000000-0000-4000-8000-000000000006"),
      requestId,
    });
    const secondContext = await createCoreRequestContextForWorkspace({
      principal: { adminUserId: principal.adminUserId },
      workspaceId: principal.workspaceId,
      resolveTenantWorkspace: resolve("00000000-0000-4000-8000-000000000007"),
      requestId: "00000000-0000-4000-8000-000000000008",
    });
    const event = createCoreDomainEvent({
      context: firstContext,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: {},
    });
    const handler = vi.fn(async () => "handled");
    await expect(
      dispatchTenantScopedEvent({
        context: secondContext,
        event,
        handler,
      }),
    ).rejects.toThrow(/Cross-tenant/);
    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects malformed tenant identity, mismatched workspace and unsupported role bindings", async () => {
    const invalidMemberships = [
      {
        adminUserId: principal.adminUserId,
        tenantId: "not-a-tenant-uuid",
        workspaceId: principal.workspaceId,
        membershipId: "00000000-0000-4000-8000-000000000006",
        role: "workspace_admin",
      },
      {
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: "00000000-0000-4000-8000-000000000099",
        membershipId: "00000000-0000-4000-8000-000000000006",
        role: "workspace_admin",
      },
      {
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        membershipId: "00000000-0000-4000-8000-000000000006",
        role: "superuser",
      },
    ];
    for (const membership of invalidMemberships) {
      await expect(
        createCoreRequestContextForWorkspace({
          principal: { adminUserId: principal.adminUserId },
          workspaceId: principal.workspaceId,
          resolveTenantWorkspace: async () => membership,
        }),
      ).rejects.toThrow();
    }
  });

  it("does not create context when membership is missing or bound to another administrator", async () => {
    const absent = async () => null;
    await expect(
      createCoreRequestContextForWorkspace({
        principal: { adminUserId: principal.adminUserId },
        workspaceId: principal.workspaceId,
        resolveTenantWorkspace: absent,
      }),
    ).resolves.toBeNull();
    await expect(
      createCoreRequestContextForWorkspace({
        principal: { adminUserId: principal.adminUserId },
        workspaceId: principal.workspaceId,
        resolveTenantWorkspace: async () => ({
          adminUserId: "00000000-0000-4000-8000-000000000099",
          tenantId: principal.tenantId,
          workspaceId: principal.workspaceId,
          membershipId: "00000000-0000-4000-8000-000000000006",
          role: "workspace_admin",
        }),
      }),
    ).rejects.toThrow(/invalid identity binding/);
  });

  it("prevents cross-tenant and cross-workspace event dispatch before handler invocation", async () => {
    const context = createCoreRequestContext({ principal, requestId });
    const event = createCoreDomainEvent({
      context,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: {},
    });
    const handler = vi.fn(async () => "handled");
    await expect(
      dispatchTenantScopedEvent({
        context: { ...context, tenantId: "00000000-0000-4000-8000-000000000099" },
        event,
        handler,
      }),
    ).rejects.toThrow(/Cross-tenant/);
    await expect(
      dispatchTenantScopedEvent({
        context: { ...context, workspaceId: "00000000-0000-4000-8000-000000000099" },
        event,
        handler,
      }),
    ).rejects.toThrow(/Cross-tenant/);
    expect(handler).not.toHaveBeenCalled();
    await expect(dispatchTenantScopedEvent({ context, event, handler })).resolves.toBe("handled");
  });

  it("binds event dispatch to the originating actor and request correlation", async () => {
    const membership = {
      adminUserId: principal.adminUserId,
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      membershipId: "00000000-0000-4000-8000-000000000041",
      role: "workspace_admin",
    };
    const firstContext = await createCoreRequestContextForWorkspace({
      principal: { adminUserId: principal.adminUserId },
      workspaceId: principal.workspaceId,
      resolveTenantWorkspace: async () => membership,
      requestId,
    });
    const secondContext = await createCoreRequestContextForWorkspace({
      principal: { adminUserId: principal.adminUserId },
      workspaceId: principal.workspaceId,
      resolveTenantWorkspace: async () => membership,
      requestId: "00000000-0000-4000-8000-000000000042",
    });
    const event = createCoreDomainEvent({
      context: firstContext,
      type: "portfolio.position.updated",
      aggregateType: "Portfolio",
      aggregateId,
      payload: {},
    });
    const handler = vi.fn(async () => "handled");
    await expect(dispatchTenantScopedEvent({ context: secondContext, event, handler })).rejects.toThrow(
      /originating request context/,
    );
    expect(handler).not.toHaveBeenCalled();
  });
});
