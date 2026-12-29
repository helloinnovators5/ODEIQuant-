import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  acknowledgeNotice,
  createNotice,
  publishNotice,
  getNoticeFeed,
  getNoticeDrafts,
  getNoticeNotifications,
  markNoticeNotificationRead,
  type NoticeFeedItem,
  type NoticeDraftItem,
  type NoticeNotificationItem,
} from "../lib/adminApi";

function formatNoticeDate(value: string | null): string {
  if (!value) return "Publication time unavailable";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "Date unavailable";
}

/** Authenticated workspace Notice Board with permission-gated authoring and durable receipts. */
export function NoticeBoard({ canManageNotices = false }: { canManageNotices?: boolean }) {
  const [feed, setFeed] = useState<NoticeFeedItem[]>([]);
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [drafts, setDrafts] = useState<NoticeDraftItem[]>([]);
  const [notifications, setNotifications] = useState<NoticeNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftSummary, setDraftSummary] = useState("");
  const [draftCategory, setDraftCategory] = useState("general");
  const [draftPinned, setDraftPinned] = useState(false);
  const [draftAcknowledgement, setDraftAcknowledgement] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [authoringError, setAuthoringError] = useState("");
  const [authoringMessage, setAuthoringMessage] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [feedResult, inboxResult, draftResult] = await Promise.all([
        getNoticeFeed(100, appliedSearch),
        getNoticeNotifications(),
        canManageNotices ? getNoticeDrafts() : Promise.resolve({ items: [] as NoticeDraftItem[] }),
      ]);
      if (
        !Array.isArray(feedResult.items) ||
        !Array.isArray(inboxResult.items) ||
        !Array.isArray(draftResult.items)
      ) {
        throw new Error("The Notice Board returned an invalid response.");
      }
      setFeed(feedResult.items);
      setNotifications(inboxResult.items);
      setDrafts(draftResult.items);
    } catch {
      setError(
        "The authenticated Notice Board could not be loaded. Sign in and select an active workspace, then retry.",
      );
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, canManageNotices]);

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

  const createAndPublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPublishing(true);
    setAuthoringError("");
    setAuthoringMessage("");
    let noticeId: string | null = null;
    try {
      const created = await createNotice({
        title: draftTitle,
        body: draftBody,
        summary: draftSummary,
        category: draftCategory,
        pinned: draftPinned,
        requiresAcknowledgement: draftAcknowledgement,
      });
      noticeId = created.item.id;
      if (!noticeId) throw new Error("The created notice identifier was missing.");
      const publication = await publishNotice(noticeId);
      if (publication.item.published !== true) {
        throw new Error("The server did not publish the created notice.");
      }
      setDraftTitle("");
      setDraftBody("");
      setDraftSummary("");
      setDraftCategory("general");
      setDraftPinned(false);
      setDraftAcknowledgement(false);
      setAuthoringMessage("Notice published to the active workspace.");
      await refresh();
    } catch {
      setAuthoringError(
        noticeId
          ? "The draft was saved, but publication was not confirmed. It has not been reported as published."
          : "The notice could not be created. No publication was attempted.",
      );
    } finally {
      setPublishing(false);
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

      {canManageNotices && (
        <section className="panel notice-authoring-panel" aria-labelledby="notice-authoring-heading">
          <div className="panel-heading">
            <div>
              <h2 id="notice-authoring-heading">Create a workspace notice</h2>
              <p>Publishing is permission-checked and audited by the server.</p>
            </div>
          </div>
          <form onSubmit={(event) => void createAndPublish(event)}>
            <label>
              Title
              <input
                value={draftTitle}
                onChange={(event) => setDraftTitle(event.target.value)}
                maxLength={180}
                required
              />
            </label>
            <label>
              Summary
              <input
                value={draftSummary}
                onChange={(event) => setDraftSummary(event.target.value)}
                maxLength={500}
              />
            </label>
            <label>
              Category
              <input
                value={draftCategory}
                onChange={(event) => setDraftCategory(event.target.value)}
                maxLength={64}
                required
              />
            </label>
            <label>
              Message
              <textarea
                value={draftBody}
                onChange={(event) => setDraftBody(event.target.value)}
                maxLength={20000}
                rows={5}
                required
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={draftPinned}
                onChange={(event) => setDraftPinned(event.target.checked)}
              />
              Pin this notice
            </label>
            <label>
              <input
                type="checkbox"
                checked={draftAcknowledgement}
                onChange={(event) => setDraftAcknowledgement(event.target.checked)}
              />
              Require acknowledgement
            </label>
            {authoringError && (
              <p role="alert" className="notice-error">
                {authoringError}
              </p>
            )}
            {authoringMessage && <p role="status">{authoringMessage}</p>}
            <button type="submit" disabled={publishing || !draftTitle.trim() || !draftBody.trim()}>
              {publishing ? "Publishing…" : "Create and publish"}
            </button>
          </form>
        </section>
      )}

      {canManageNotices && (
        <section className="panel notice-drafts-panel" aria-labelledby="notice-drafts-heading">
          <div className="panel-heading">
            <div>
              <h2 id="notice-drafts-heading">Drafts and scheduled notices</h2>
              <p>Unpublished workspace notices visible only to notice managers.</p>
            </div>
            <span className="subtle-tag">{drafts.length} drafts</span>
          </div>
          {drafts.length === 0 ? (
            <div className="empty-state compact">
              <strong>No drafts or scheduled notices</strong>
              <p>Saved drafts and future announcements will appear here.</p>
            </div>
          ) : (
            <ul className="notice-inbox-list">
              {drafts.map((item) => (
                <li key={item.id}>
                  <div className="notice-inbox-meta">
                    <span className="subtle-tag">{item.category}</span>
                    <span className="subtle-tag">{item.status}</span>
                    <time dateTime={item.updatedAt}>Updated {formatNoticeDate(item.updatedAt)}</time>
                  </div>
                  <strong>{item.title}</strong>
                  {item.summary && <p>{item.summary}</p>}
                  {item.publishAt && <small>Scheduled for {formatNoticeDate(item.publishAt)}</small>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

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
          <search className="notice-search-form">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setAppliedSearch(searchText.trim());
              }}
            >
              <label htmlFor="notice-board-search">Search notices</label>
              <input
                id="notice-board-search"
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                maxLength={120}
                placeholder="Search title, message, summary or category"
              />
              <button type="submit" disabled={loading}>
                Search
              </button>
              {appliedSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchText("");
                    setAppliedSearch("");
                  }}
                  disabled={loading}
                >
                  Clear
                </button>
              )}
            </form>
          </search>
          {loading && feed.length === 0 ? (
            <div className="empty-state compact">
              <strong>Loading workspace notices…</strong>
            </div>
          ) : feed.length === 0 ? (
            <div className="empty-state compact">
              <strong>{appliedSearch ? "No matching notices" : "No published notices"}</strong>
              <p>
                {appliedSearch
                  ? "Try a different search term or clear the search."
                  : "New announcements will appear here when published for this workspace."}
              </p>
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
