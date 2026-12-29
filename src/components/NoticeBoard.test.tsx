import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NoticeBoard } from "./NoticeBoard";

const { api } = vi.hoisted(() => ({
  api: {
    getNoticeFeed: vi.fn(),
    getNoticeDrafts: vi.fn(),
    getNoticeNotifications: vi.fn(),
    markNoticeNotificationRead: vi.fn(),
    acknowledgeNotice: vi.fn(),
    createNotice: vi.fn(),
    publishNotice: vi.fn(),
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
    api.getNoticeDrafts.mockReset().mockResolvedValue({ items: [] });
    api.getNoticeNotifications.mockReset().mockResolvedValue({ items: [notification] });
    api.markNoticeNotificationRead.mockReset().mockResolvedValue({
      item: { markedRead: true, notificationId: notification.id, readAt: "2026-12-28T09:00:00.000Z" },
    });
    api.createNotice.mockReset().mockResolvedValue({ item: { id: notice.id, status: "draft" } });
    api.publishNotice.mockReset().mockResolvedValue({ item: { published: true, noticeId: notice.id } });
    api.acknowledgeNotice.mockReset().mockResolvedValue({
      item: { acknowledged: true, noticeId: notice.id, acknowledgedAt: "2026-12-28T09:00:00.000Z" },
    });
  });

  it("loads workspace notices and a durable notification inbox", async () => {
    render(<NoticeBoard />);
    expect(await screen.findByRole("heading", { name: "Scheduled maintenance" })).toBeInTheDocument();
    expect(screen.getAllByText("1 unread")).toHaveLength(2);
    expect(api.getNoticeFeed).toHaveBeenCalledOnce();
    expect(api.getNoticeNotifications).toHaveBeenCalledOnce();
  });

  it("searches the published feed and clears the active search", async () => {
    render(<NoticeBoard />);
    const search = await screen.findByRole("searchbox", { name: "Search notices" });
    fireEvent.change(search, { target: { value: "maintenance" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(api.getNoticeFeed).toHaveBeenLastCalledWith(100, "maintenance"));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(api.getNoticeFeed).toHaveBeenLastCalledWith(100, ""));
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

  it("shows authoring only when the server permission is present and publishes the created notice", async () => {
    render(<NoticeBoard canManageNotices />);
    expect(await screen.findByRole("heading", { name: "Create a workspace notice" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Release update" } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "A new release is available." } });
    fireEvent.click(screen.getByRole("button", { name: "Create and publish" }));

    await waitFor(() =>
      expect(api.createNotice).toHaveBeenCalledWith({
        title: "Release update",
        body: "A new release is available.",
        summary: "",
        category: "general",
        pinned: false,
        requiresAcknowledgement: false,
      }),
    );
    await waitFor(() => expect(api.publishNotice).toHaveBeenCalledWith(notice.id));
    expect(await screen.findByRole("status")).toHaveTextContent("Notice published");
  });

  it("shows drafts and scheduled notices only to users with notice-management permission", async () => {
    api.getNoticeDrafts.mockResolvedValueOnce({
      items: [
        {
          id: "00000000-0000-4000-8000-000000000013",
          title: "Next release",
          summary: "Planned release notes.",
          category: "release",
          status: "scheduled",
          publishAt: "2027-01-02T10:00:00.000Z",
          expiresAt: null,
          updatedAt: "2026-12-28T10:00:00.000Z",
        },
      ],
    });
    render(<NoticeBoard canManageNotices />);
    expect(await screen.findByRole("heading", { name: "Drafts and scheduled notices" })).toBeInTheDocument();
    expect(await screen.findByText("Next release")).toBeInTheDocument();
    expect(screen.getByText("scheduled")).toBeInTheDocument();
    expect(api.getNoticeDrafts).toHaveBeenCalledOnce();
  });

  it("does not expose authoring controls without the server management permission", async () => {
    render(<NoticeBoard canManageNotices={false} />);
    expect(await screen.findByRole("heading", { name: "Published notices" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Create a workspace notice" })).not.toBeInTheDocument();
  });

  it("does not claim publication when the server declines the publish transition", async () => {
    api.publishNotice.mockResolvedValueOnce({ item: { published: false } });
    render(<NoticeBoard canManageNotices />);
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Release update" } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "A new release is available." } });
    fireEvent.click(screen.getByRole("button", { name: "Create and publish" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("publication was not confirmed");
  });

  it("does not claim publication when the publish operation fails after draft creation", async () => {
    api.publishNotice.mockRejectedValueOnce(new Error("denied"));
    render(<NoticeBoard canManageNotices />);
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Release update" } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "A new release is available." } });
    fireEvent.click(screen.getByRole("button", { name: "Create and publish" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("draft was saved");
  });

  it("does not claim a read receipt when the server rejects the mutation", async () => {
    api.markNoticeNotificationRead.mockRejectedValueOnce(new Error("denied"));
    render(<NoticeBoard />);
    fireEvent.click(await screen.findByRole("button", { name: "Mark as read" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("receipt was not assumed.");
  });
});
