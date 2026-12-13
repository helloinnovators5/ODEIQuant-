import { useEffect, useState } from "react";
import { getAdminWorkspaces, type WorkspaceDiscoverySnapshot } from "../lib/adminApi";
import { selectAdminWorkspace } from "../lib/api";

interface WorkspaceSelectorProps {
  authenticated: boolean;
  onSelected: () => Promise<void>;
}

export function WorkspaceSelector({ authenticated, onSelected }: WorkspaceSelectorProps) {
  const [snapshot, setSnapshot] = useState<WorkspaceDiscoverySnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!authenticated) {
      setSnapshot(null);
      setLoading(false);
      setError("");
      setMessage("");
      return () => {
        active = false;
      };
    }
    setLoading(true);
    setError("");
    getAdminWorkspaces()
      .then((result) => {
        if (active) setSnapshot(result);
      })
      .catch(() => {
        if (active) {
          setSnapshot(null);
          setError("Workspace memberships could not be loaded for this session.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authenticated]);

  async function loadMore() {
    if (!snapshot?.nextCursor || loadingMore || selecting) return;
    setLoadingMore(true);
    setError("");
    try {
      const nextPage = await getAdminWorkspaces(snapshot.nextCursor);
      setSnapshot((current) => {
        if (!current) return nextPage;
        const knownIds = new Set(current.items.map((item) => item.workspaceId));
        const items = [
          ...current.items,
          ...nextPage.items.filter((item) => !knownIds.has(item.workspaceId)),
        ];
        return {
          ...nextPage,
          items,
          selectedWorkspaceId: nextPage.selectedWorkspaceId ?? current.selectedWorkspaceId,
        };
      });
    } catch {
      setError("More workspace memberships could not be loaded. Retry to continue.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSelection(workspaceId: string) {
    if (!workspaceId || workspaceId === snapshot?.selectedWorkspaceId) return;
    setSelecting(true);
    setError("");
    setMessage("");
    try {
      const selected = await selectAdminWorkspace(workspaceId);
      setSnapshot((current) =>
        current ? { ...current, selectedWorkspaceId: selected.workspaceId } : current,
      );
      setMessage("Workspace selection was confirmed by the server.");
      await onSelected();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workspace selection failed.");
    } finally {
      setSelecting(false);
    }
  }

  return (
    <div className="workspace-selector">
      <div className="workspace-label">WORKSPACE</div>
      {!authenticated ? (
        <div className="workspace-switch" role="status">
          <span className="workspace-dot" aria-hidden="true" />
          <span>Sign in to load memberships</span>
        </div>
      ) : loading ? (
        <div className="workspace-switch" role="status">
          Loading workspaces…
        </div>
      ) : error && !snapshot ? (
        <div className="workspace-switch workspace-unavailable" role="alert">
          {error}
        </div>
      ) : snapshot && snapshot.items.length > 0 ? (
        <>
          <label className="workspace-switch workspace-switch-select">
            <span className="workspace-dot" aria-hidden="true" />
            <select
              aria-label="Select workspace"
              value={snapshot.selectedWorkspaceId ?? ""}
              disabled={selecting}
              onChange={(event) => void handleSelection(event.target.value)}
            >
              <option value="" disabled>
                Choose a workspace
              </option>
              {snapshot.selectedWorkspaceId &&
                !snapshot.items.some((item) => item.workspaceId === snapshot.selectedWorkspaceId) && (
                  <option value={snapshot.selectedWorkspaceId} disabled>
                    Previously selected workspace unavailable
                  </option>
                )}
              {snapshot.items.map((item) => (
                <option key={item.workspaceId} value={item.workspaceId}>
                  {item.tenantName} / {item.workspaceName} · {item.role}
                </option>
              ))}
            </select>
            {selecting && <span className="workspace-selecting">Saving…</span>}
          </label>
          {snapshot.hasMore && snapshot.nextCursor && (
            <button
              type="button"
              className="workspace-load-more"
              onClick={() => void loadMore()}
              disabled={loadingMore || selecting}
            >
              {loadingMore ? "Loading workspaces…" : "Load more workspaces"}
            </button>
          )}
          {message && (
            <p className="workspace-hint" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="workspace-hint workspace-error" role="alert">
              {error}
            </p>
          )}
        </>
      ) : (
        <div className="workspace-switch" role="status">
          <span className="workspace-dot" aria-hidden="true" />
          <span>No active workspace memberships</span>
        </div>
      )}
    </div>
  );
}
