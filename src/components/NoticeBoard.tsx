import { useCallback, useEffect, useState } from "react";
import {
  acknowledgeNotice,
  getNoticeFeed,
  getNoticeNotifications,
  markNoticeNotificationRead,
  type NoticeFeedItem,
  type NoticeNotificationItem,
} from "../lib/adminApi";

function formatNoticeDate(value: string | null): string {
  if (!value) return "Publication time unavailable";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "Date unavailable";
}

/** Authenticated workspace Notice Board: published feed, durable inbox and read/acknowledgement receipts. */
export function NoticeBoard() {
  const [feed, setFeed] = useState<NoticeFeedItem[]>([]);
  const [notifications, setNotifications] = useState<NoticeNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [feedResult, inboxResult] = await Promise.all([getNoticeFeed(), getNoticeNotifications()]);
      if (!Array.isArray(feedResult.items) || !Array.isArray(inboxResult.items)) {
        throw new Error("The Notice Board returned an invalid response.");
      }
      setFeed(feedResult.items);
      setNotifications(inboxResult.items);
    } catch {
      setError(
        "The authenticated Notice Board could not be loaded. Sign in and select an active workspace, then retry.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const markRead = async (item: NoticeNotificationItem) => {
    setPendingId(item.id);
    setActionError("");
    try {
      await markNoticeNotificationRead(item.id);
      await refresh();
    } catch {
      setActionError("This notification could not be marked as read. Your receipt was not assumed.");
    } finally {
      setPendingId(null);
    }
  };

  const acknowledge = async (item: NoticeFeedItem) => {
    setPendingId(item.id);
    setActionError("");
    try {
      await acknowledgeNotice(item.id);
      await refresh();
    } catch {
      setActionError("The acknowledgement could not be recorded. No receipt is being claimed.");
    } finally {
      setPendingId(null);
    }
  };

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <section className="page-content notice-board-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE · NOTICE BOARD</div>
          <h1>Workspace Notice Board</h1>
          <p>Published announcements, your durable notification inbox and acknowledgement receipts.</p>
        </div>
        <div className="heading-tags">
          <span className="health-badge">{unreadCount} unread</span>
          <button
            type="button"
            className="notice-refresh-button"
            onClick={() => void refresh()}
            disabled={loading}
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="notice-board-boundary notice">
        <span className="notice-icon" aria-hidden="true">
          i
        </span>
        <div>
          <strong>Workspace-scoped and server-authoritative</strong>
          <p>
            Only published notices for the active workspace are shown. Read and acknowledgement receipts are
            persisted by the server and require an authenticated session.
          </p>
        </div>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          <strong>Notice Board unavailable</strong>
          <p>{error}</p>
          <button type="button" onClick={() => void refresh()}>
            Retry
          </button>
        </div>
      )}
      {actionError && (
        <div className="notice notice-error" role="alert">
          {actionError}
        </div>
      )}

      <div className="notice-board-grid">
        <section className="panel notice-board-feed" aria-labelledby="notice-feed-heading">
          <div className="panel-heading">
            <div>
              <h2 id="notice-feed-heading">Published notices</h2>
              <p>Announcements visible to the active workspace membership.</p>
            </div>
            <span className="subtle-tag">{feed.length} notices</span>
          </div>
          {loading && feed.length === 0 ? (
            <div className="empty-state compact">
              <strong>Loading workspace notices…</strong>
            </div>
          ) : feed.length === 0 ? (
            <div className="empty-state compact">
              <strong>No published notices</strong>
              <p>New announcements will appear here when published for this workspace.</p>
            </div>
          ) : (
            <div className="notice-feed-list">
              {feed.map((item) => (
                <article className="notice-feed-card" key={item.id}>
                  <div className="notice-feed-meta">
                    <span className="subtle-tag">{item.category}</span>
                    {item.pinned && <span className="notice-pinned">Pinned</span>}
                    <time dateTime={item.publishedAt ?? undefined}>{formatNoticeDate(item.publishedAt)}</time>
                  </div>
                  <h3>{item.title}</h3>
                  {item.summary && <p className="notice-feed-summary">{item.summary}</p>}
                  <p className="notice-feed-body">{item.body}</p>
                  {item.expiresAt && <small>Expires {formatNoticeDate(item.expiresAt)}</small>}
                  {item.requiresAcknowledgement && (
                    <div className="notice-acknowledgement">
                      <span>Acknowledgement required</span>
                      <button
                        type="button"
                        onClick={() => void acknowledge(item)}
                        disabled={pendingId === item.id}
                      >
                        {pendingId === item.id ? "Recording…" : "Acknowledge"}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel notice-board-inbox" aria-labelledby="notice-inbox-heading">
          <div className="panel-heading">
            <div>
              <h2 id="notice-inbox-heading">Notification inbox</h2>
              <p>Durable, recipient-scoped notifications.</p>
            </div>
            <span className="subtle-tag">{unreadCount} unread</span>
          </div>
          {loading && notifications.length === 0 ? (
            <div className="empty-state compact">
              <strong>Loading notifications…</strong>
            </div>
          ) : notifications.length === 0 ? (
            <div className="empty-state compact">
              <strong>Your inbox is clear</strong>
              <p>New workspace notifications will be listed here.</p>
            </div>
          ) : (
            <ul className="notice-inbox-list">
              {notifications.map((item) => (
                <li key={item.id} className={item.readAt ? "is-read" : "is-unread"}>
                  <div className="notice-inbox-meta">
                    <span className="subtle-tag">{item.category}</span>
                    <time dateTime={item.createdAt}>{formatNoticeDate(item.createdAt)}</time>
                  </div>
                  <strong>{item.title}</strong>
                  {item.summary && <p>{item.summary}</p>}
                  <div className="notice-inbox-actions">
                    {item.readAt ? (
                      <small>Read {formatNoticeDate(item.readAt)}</small>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void markRead(item)}
                        disabled={pendingId === item.id}
                      >
                        {pendingId === item.id ? "Saving…" : "Mark as read"}
                      </button>
                    )}
                    {item.requiresAcknowledgement && <small>Acknowledgement required</small>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
