import { useEffect, useRef, useState } from "react";
import { getAdminWorkspaces, type WorkspaceDiscoverySnapshot } from "../lib/adminApi";
import { selectAdminWorkspace } from "../lib/api";

interface WorkspaceSelectorProps {
  authenticated: boolean;
  onSelected: () => Promise<void>;
  onRoleChanged: (role: string | null | undefined) => void;
}

export function WorkspaceSelector({ authenticated, onSelected, onRoleChanged }: WorkspaceSelectorProps) {
  const [snapshot, setSnapshot] = useState<WorkspaceDiscoverySnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requestGeneration = useRef(0);
  const onRoleChangedRef = useRef(onRoleChanged);
  onRoleChangedRef.current = onRoleChanged;

  useEffect(() => {
    let active = true;
    const generation = ++requestGeneration.current;
    if (!authenticated) {
      setSnapshot(null);
      setLoading(false);
      setLoadingMore(false);
      setSelecting(false);
      setError("");
      setMessage("");
      onRoleChangedRef.current(null);
      return () => {
        active = false;
        if (requestGeneration.current === generation) requestGeneration.current += 1;
      };
    }
    onRoleChangedRef.current(undefined);
    setLoading(true);
    setError("");
    getAdminWorkspaces()
      .then((result) => {
        if (active && requestGeneration.current === generation) {
          setSnapshot(result);
          onRoleChangedRef.current(result.selectedWorkspaceRole);
        }
      })
      .catch(() => {
        if (active && requestGeneration.current === generation) {
          setSnapshot(null);
          onRoleChangedRef.current(null);
          setError("Workspace memberships could not be loaded for this session.");
        }
      })
      .finally(() => {
        if (active && requestGeneration.current === generation) setLoading(false);
      });
    return () => {
      active = false;
      if (requestGeneration.current === generation) requestGeneration.current += 1;
    };
  }, [authenticated]);

  async function loadMore() {
    if (!snapshot?.nextCursor || loadingMore || selecting) return;
    const generation = requestGeneration.current;
    setLoadingMore(true);
    setError("");
    try {
      const nextPage = await getAdminWorkspaces(snapshot.nextCursor);
      if (generation !== requestGeneration.current) return;
      setSnapshot((current) => {
        if (!current) return nextPage;
        const knownIds = new Set(current.items.map((item) => item.workspaceId));
        const items = [...current.items, ...nextPage.items.filter((item) => !knownIds.has(item.workspaceId))];
        return {
          ...nextPage,
          items,
          selectedWorkspaceId: nextPage.selectedWorkspaceId ?? current.selectedWorkspaceId,
          selectedWorkspaceRole: nextPage.selectedWorkspaceRole ?? current.selectedWorkspaceRole,
        };
      });
    } catch {
      if (generation === requestGeneration.current) {
        setError("More workspace memberships could not be loaded. Retry to continue.");
      }
    } finally {
      if (generation === requestGeneration.current) setLoadingMore(false);
    }
  }

  async function handleSelection(workspaceId: string) {
    if (!workspaceId || workspaceId === snapshot?.selectedWorkspaceId) return;
    const generation = requestGeneration.current;
    const isCurrent = () => requestGeneration.current === generation;
    setSelecting(true);
    setError("");
    setMessage("");
    try {
      const selected = await selectAdminWorkspace(workspaceId);
      // A workspace selection can finish after sign-out or a session change. Never
      // restore the old membership role or refresh privileged data in that session.
      if (!isCurrent()) return;
      setSnapshot((current) =>
        current
          ? {
              ...current,
              selectedWorkspaceId: selected.workspaceId,
              selectedWorkspaceRole: selected.role,
            }
          : current,
      );
      setMessage("Workspace selection was confirmed by the server.");
      onRoleChanged(selected.role);
      await onSelected();
    } catch (cause) {
      if (isCurrent()) {
        setError(cause instanceof Error ? cause.message : "Workspace selection failed.");
      }
    } finally {
      if (isCurrent()) setSelecting(false);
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
