import { describe, expect, it } from "vitest";
import {
  canViewNotice,
  createNoticeAcknowledgement,
  createNoticeDraft,
  resolveNoticeStatus,
  sortNoticesForFeed,
  validateNoticeLifecycleBatchResult,
} from "./notice-board.mjs";

const base = {
  tenantId: "tenant-a",
  workspaceId: "workspace-a",
  title: "Scheduled maintenance",
  body: "The platform will be read-only during maintenance.",
  createdBy: "admin-1",
};

describe("notice lifecycle batch result validation", () => {
  it("accepts reconciled committed transition counts", () => {
    expect(
      validateNoticeLifecycleBatchResult(
        {
          processedCount: 2,
          publishedCount: 1,
          expiredCount: 1,
          transitions: [{ status: "published" }, { status: "expired" }],
        },
        { limit: 10 },
      ),
    ).toEqual({ processedCount: 2, publishedCount: 1, expiredCount: 1 });
  });

  it("rejects count mismatches, unsupported states and malformed records", () => {
    expect(() =>
      validateNoticeLifecycleBatchResult({
        processedCount: 2,
        publishedCount: 2,
        expiredCount: 0,
        transitions: [{ status: "published" }],
      }),
    ).toThrow(/do not reconcile/);
    expect(() =>
      validateNoticeLifecycleBatchResult({
        processedCount: 1,
        publishedCount: 0,
        expiredCount: 1,
        transitions: [{ status: "archived" }],
      }),
    ).toThrow(/do not reconcile/);
    const unsafe = {};
    Object.defineProperty(unsafe, "status", { enumerable: true, get: () => "published" });
    expect(() =>
      validateNoticeLifecycleBatchResult({
        processedCount: 1,
        publishedCount: 1,
        expiredCount: 0,
        transitions: [unsafe],
      }),
    ).toThrow(/own data properties/);
  });
});

describe("notice board domain", () => {
  it("creates a tenant/workspace-scoped draft and identifies future schedules", () => {
    expect(createNoticeDraft(base).status).toBe("draft");
    expect(
      createNoticeDraft({
        ...base,
        publishAt: "2027-01-01T00:00:00Z",
        now: "2026-12-26T00:00:00Z",
      }).status,
    ).toBe("scheduled");
  });

  it("validates audience targets and lifecycle dates", () => {
    expect(() => createNoticeDraft({ ...base, audience: { type: "roles", ids: [] } })).toThrow(
      /at least one/,
    );
    expect(() =>
      createNoticeDraft({
        ...base,
        publishAt: "2027-02-01",
        expiresAt: "2027-01-01",
      }),
    ).toThrow(/later/);
    expect(() => createNoticeDraft({ ...base, audience: { type: "unsupported" } })).toThrow(/audience/);
  });

  it("resolves scheduled, published, expired and archived states", () => {
    const notice = {
      status: "scheduled",
      publishAt: "2027-01-01T00:00:00Z",
      expiresAt: "2027-02-01T00:00:00Z",
    };
    expect(resolveNoticeStatus(notice, "2026-12-31T23:59:59Z")).toBe("scheduled");
    expect(resolveNoticeStatus(notice, "2027-01-01T00:00:00Z")).toBe("published");
    expect(resolveNoticeStatus(notice, "2027-02-01T00:00:00Z")).toBe("expired");
    expect(resolveNoticeStatus({ status: "archived" }, Date.now())).toBe("archived");
  });

  it("enforces tenant/workspace and audience boundaries", () => {
    const notice = createNoticeDraft({
      ...base,
      audience: { type: "roles", ids: ["admin"] },
    });
    const viewer = {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      userId: "u-1",
      roles: ["admin"],
    };
    const published = {
      ...notice,
      status: "published",
      publishAt: null,
      expiresAt: null,
    };
    expect(canViewNotice(published, viewer)).toBe(true);
    expect(canViewNotice(published, { ...viewer, roles: ["viewer"] })).toBe(false);
    expect(canViewNotice(published, { ...viewer, tenantId: "tenant-b" })).toBe(false);
    expect(canViewNotice({ ...published, status: "draft" }, viewer)).toBe(false);
  });

  it("fails closed for malformed lifecycle dates and invalid visibility clocks", () => {
    const viewer = {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      userId: "u-1",
      roles: [],
    };
    const validNotice = {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      status: "published",
      publishAt: null,
      expiresAt: null,
      audience: { type: "all", ids: [] },
    };
    expect(canViewNotice({ ...validNotice, publishAt: "not-a-date" }, viewer)).toBe(false);
    expect(canViewNotice({ ...validNotice, expiresAt: "not-a-date" }, viewer)).toBe(false);
    expect(canViewNotice(validNotice, viewer, "not-a-date")).toBe(false);
    expect(canViewNotice({ ...validNotice, status: "unknown" }, viewer)).toBe(false);
  });

  it("rejects unsafe audience arrays without invoking accessor properties", () => {
    const sparse = [];
    sparse.length = 1;
    let getterCalled = false;
    const accessor = [];
    Object.defineProperty(accessor, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "admin";
      },
    });
    accessor.length = 1;
    expect(() => createNoticeDraft({ ...base, audience: { type: "roles", ids: sparse } })).toThrow(/dense/);
    expect(() => createNoticeDraft({ ...base, audience: { type: "roles", ids: accessor } })).toThrow(/dense/);
    expect(getterCalled).toBe(false);
  });

  it("fails closed for unsafe viewer roles and stored audience targets", () => {
    const notice = {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      status: "published",
      audience: { type: "roles", ids: ["admin"] },
    };
    const viewer = {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      userId: "u-1",
      roles: ["admin"],
    };
    const unsafeRoles = [];
    Object.defineProperty(unsafeRoles, "0", { get: () => "admin", enumerable: true });
    unsafeRoles.length = 1;
    expect(canViewNotice(notice, { ...viewer, roles: unsafeRoles })).toBe(false);
    const unsafeIds = [];
    unsafeIds.length = 1;
    expect(canViewNotice({ ...notice, audience: { type: "roles", ids: unsafeIds } }, viewer)).toBe(false);

    let getterCalled = false;
    const unsafeAudience = {};
    Object.defineProperty(unsafeAudience, "type", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "all";
      },
    });
    expect(canViewNotice({ ...notice, audience: unsafeAudience }, viewer)).toBe(false);
    expect(getterCalled).toBe(false);
  });

  it("rejects unsupported audience properties and fails closed for stored audience extensions", () => {
    expect(() =>
      createNoticeDraft({
        ...base,
        audience: { type: "all", ids: [], deliveryMode: "external" },
      }),
    ).toThrow(/unsupported properties/);

    const notice = {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      status: "published",
      publishAt: null,
      expiresAt: null,
      audience: { type: "all", ids: [], elevated: true },
    };
    expect(
      canViewNotice(notice, {
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        userId: "user-a",
        roles: [],
      }),
    ).toBe(false);
  });

  it("rejects accessor-backed notice draft and audience records without invoking getters", () => {
    let getterCalled = false;
    const unsafeDraft = { ...base };
    Object.defineProperty(unsafeDraft, "title", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "Unsafe title";
      },
    });
    expect(() => createNoticeDraft(unsafeDraft)).toThrow(/own data properties/);

    const unsafeAudience = { type: "all" };
    Object.defineProperty(unsafeAudience, "type", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "all";
      },
    });
    expect(() => createNoticeDraft({ ...base, audience: unsafeAudience })).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects unsafe lifecycle and acknowledgement records without invoking getters", () => {
    let getterCalled = false;
    const unsafeNotice = { publishAt: null, expiresAt: null };
    Object.defineProperty(unsafeNotice, "status", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "published";
      },
    });
    expect(() => resolveNoticeStatus(unsafeNotice)).toThrow(/own data properties/);

    const notice = {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      status: "published",
      audience: { type: "all", ids: [] },
    };
    const unsafeViewer = { tenantId: "tenant-a", workspaceId: "workspace-a" };
    Object.defineProperty(unsafeViewer, "userId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "u-1";
      },
    });
    expect(canViewNotice(notice, unsafeViewer)).toBe(false);

    const unsafeAcknowledgement = {
      noticeId: "n-1",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      userId: "u-1",
    };
    Object.defineProperty(unsafeAcknowledgement, "userId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "u-1";
      },
    });
    expect(() => createNoticeAcknowledgement(unsafeAcknowledgement)).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("creates scoped acknowledgement records and sorts pinned notices first", () => {
    const receipt = createNoticeAcknowledgement({
      noticeId: "n-1",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      userId: "u-1",
    });
    expect(receipt.noticeId).toBe("n-1");
    expect(() =>
      createNoticeAcknowledgement({
        noticeId: "n-1",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).toThrow(/userId/);

    const feed = sortNoticesForFeed([
      { id: "new", publishAt: "2026-12-26T12:00:00Z" },
      { id: "pinned", pinned: true, publishAt: "2026-12-25T12:00:00Z" },
    ]);
    expect(feed.map((item) => item.id)).toEqual(["pinned", "new"]);
  });
  it("validates feed timestamps without invoking attacker-controlled coercion", () => {
    let coercionCalled = false;
    const unsafeDate = {
      valueOf() {
        coercionCalled = true;
        throw new Error("untrusted date coercion executed");
      },
    };
    expect(() => sortNoticesForFeed([{ id: "bad", publishAt: unsafeDate }])).toThrow(
      /string, numeric timestamp or Date instance/,
    );
    expect(() => sortNoticesForFeed([{ id: "bad", createdAt: "not-a-date" }])).toThrow(/valid date/);
    const sorted = sortNoticesForFeed([
      { id: "older", publishAt: new Date("2026-12-27T00:00:00Z") },
      { id: "newer", publishAt: "2026-12-28T00:00:00Z" },
    ]);
    expect(sorted.map((item) => item.id)).toEqual(["newer", "older"]);
    expect(coercionCalled).toBe(false);
  });

  it("rejects sparse feed arrays and accessor-backed feed records without invoking getters", () => {
    const sparse = [];
    sparse.length = 1;
    expect(() => sortNoticesForFeed(sparse)).toThrow(/dense/);

    let getterCalled = false;
    const unsafeNotice = { id: "n-1" };
    Object.defineProperty(unsafeNotice, "pinned", {
      enumerable: true,
      get() {
        getterCalled = true;
        return true;
      },
    });
    expect(() => sortNoticesForFeed([unsafeNotice])).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects object-based date coercion without invoking attacker-controlled valueOf", () => {
    let coercionCalled = false;
    const unsafeDate = {
      valueOf() {
        coercionCalled = true;
        throw new Error("untrusted date coercion executed");
      },
    };
    expect(() => createNoticeDraft({ ...base, publishAt: unsafeDate })).toThrow(
      /string, numeric timestamp or Date instance/,
    );
    expect(() => createNoticeDraft({ ...base, now: unsafeDate })).toThrow(
      /string, numeric timestamp or Date instance/,
    );
    const scheduled = createNoticeDraft({
      ...base,
      publishAt: new Date("2026-12-28T00:00:00Z"),
      now: new Date("2026-12-27T00:00:00Z"),
    });
    expect(scheduled.status).toBe("scheduled");
    expect(
      resolveNoticeStatus(
        { status: "published", publishAt: "2026-12-26T00:00:00Z" },
        new Date("2026-12-27T00:00:00Z"),
      ),
    ).toBe("published");
    expect(() =>
      resolveNoticeStatus({
        status: "published",
        expiresAt: unsafeDate,
      }),
    ).toThrow(/string, numeric timestamp or Date instance/);
    expect(coercionCalled).toBe(false);
  });

  it("rejects invalid stored lifecycle timestamps instead of treating them as live", () => {
    expect(() =>
      resolveNoticeStatus({ status: "published", expiresAt: "not-a-date" }, "2026-12-27T00:00:00Z"),
    ).toThrow(/valid date/);
    expect(() => resolveNoticeStatus({ status: "published", publishAt: {} }, "2026-12-27T00:00:00Z")).toThrow(
      /string, numeric timestamp or Date instance/,
    );
  });
});
