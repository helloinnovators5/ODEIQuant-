import { describe, expect, it } from "vitest";
import {
  canViewNotice,
  createNoticeAcknowledgement,
  createNoticeDraft,
  resolveNoticeStatus,
  sortNoticesForFeed,
} from "./notice-board.mjs";

const base = {
  tenantId: "tenant-a",
  workspaceId: "workspace-a",
  title: "Scheduled maintenance",
  body: "The platform will be read-only during maintenance.",
  createdBy: "admin-1",
};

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
    expect(() =>
      createNoticeDraft({ ...base, audience: { type: "roles", ids: [] } }),
    ).toThrow(/at least one/);
    expect(() =>
      createNoticeDraft({
        ...base,
        publishAt: "2027-02-01",
        expiresAt: "2027-01-01",
      }),
    ).toThrow(/later/);
    expect(() =>
      createNoticeDraft({ ...base, audience: { type: "unsupported" } }),
    ).toThrow(/audience/);
  });

  it("resolves scheduled, published, expired and archived states", () => {
    const notice = {
      status: "scheduled",
      publishAt: "2027-01-01T00:00:00Z",
      expiresAt: "2027-02-01T00:00:00Z",
    };
    expect(resolveNoticeStatus(notice, "2026-12-31T23:59:59Z")).toBe(
      "scheduled",
    );
    expect(resolveNoticeStatus(notice, "2027-01-01T00:00:00Z")).toBe(
      "published",
    );
    expect(resolveNoticeStatus(notice, "2027-02-01T00:00:00Z")).toBe(
      "expired",
    );
    expect(resolveNoticeStatus({ status: "archived" }, Date.now())).toBe(
      "archived",
    );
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
    expect(canViewNotice(published, { ...viewer, roles: ["viewer"] })).toBe(
      false,
    );
    expect(canViewNotice(published, { ...viewer, tenantId: "tenant-b" })).toBe(
      false,
    );
    expect(canViewNotice({ ...published, status: "draft" }, viewer)).toBe(
      false,
    );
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
});
