import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NoticeBoard } from "./NoticeBoard";

const { api } = vi.hoisted(() => ({
  api: {
    getNoticeFeed: vi.fn(),
    getNoticeNotifications: vi.fn(),
    markNoticeNotificationRead: vi.fn(),
    acknowledgeNotice: vi.fn(),
  },
}));

vi.mock("../lib/adminApi", () => api);

const notice = {
  id: "00000000-0000-4000-8000-000000000011",
  title: "Scheduled maintenance",
  body: "The workspace service will be read-only during maintenance.",
  summary: "Planned service maintenance.",
  category: "operations",
  pinned: true,
  requiresAcknowledgement: true,
  publishedAt: "2026-12-28T08:00:00.000Z",
  createdAt: "2026-12-28T07:00:00.000Z",
  expiresAt: null,
};

const notification = {
  id: "00000000-0000-4000-8000-000000000012",
  noticeId: notice.id,
  title: notice.title,
  summary: notice.summary,
  category: notice.category,
  requiresAcknowledgement: true,
  pinned: true,
  publishedAt: notice.publishedAt,
  createdAt: notice.createdAt,
  readAt: null,
};

describe("workspace Notice Board", () => {
  beforeEach(() => {
    api.getNoticeFeed.mockReset().mockResolvedValue({ items: [notice] });
    api.getNoticeNotifications.mockReset().mockResolvedValue({ items: [notification] });
    api.markNoticeNotificationRead.mockReset().mockResolvedValue({
      item: { markedRead: true, notificationId: notification.id, readAt: "2026-12-28T09:00:00.000Z" },
    });
    api.acknowledgeNotice.mockReset().mockResolvedValue({
      item: { acknowledged: true, noticeId: notice.id, acknowledgedAt: "2026-12-28T09:00:00.000Z" },
    });
  });

  it("loads workspace notices and a durable notification inbox", async () => {
    render(<NoticeBoard />);
    expect(await screen.findByRole("heading", { name: "Scheduled maintenance" })).toBeInTheDocument();
    expect(screen.getByText("1 unread")).toBeInTheDocument();
    expect(api.getNoticeFeed).toHaveBeenCalledOnce();
    expect(api.getNoticeNotifications).toHaveBeenCalledOnce();
  });

  it("records read receipts and refreshes the inbox", async () => {
    render(<NoticeBoard />);
    fireEvent.click(await screen.findByRole("button", { name: "Mark as read" }));
    await waitFor(() => expect(api.markNoticeNotificationRead).toHaveBeenCalledWith(notification.id));
    await waitFor(() => expect(api.getNoticeNotifications).toHaveBeenCalledTimes(2));
  });

  it("records required notice acknowledgements", async () => {
    render(<NoticeBoard />);
    fireEvent.click(await screen.findByRole("button", { name: "Acknowledge" }));
    await waitFor(() => expect(api.acknowledgeNotice).toHaveBeenCalledWith(notice.id));
  });

  it("does not claim a read receipt when the server rejects the mutation", async () => {
    api.markNoticeNotificationRead.mockRejectedValueOnce(new Error("denied"));
    render(<NoticeBoard />);
    fireEvent.click(await screen.findByRole("button", { name: "Mark as read" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No receipt is being claimed.");
  });
});
