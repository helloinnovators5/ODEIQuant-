import { useCallback, useEffect, useRef, useState } from "react";
import {
  createWorkspaceInvitation,
  getWorkspaceInvitations,
  revokeWorkspaceInvitation,
  type WorkspaceInvitation,
} from "../lib/adminApi";

interface WorkspaceMembersProps {
  authenticated: boolean;
}

export function WorkspaceMembers({ authenticated }: WorkspaceMembersProps) {
  const [items, setItems] = useState<WorkspaceInvitation[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceInvitation["role"]>("workspace_member");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [deliveryState, setDeliveryState] = useState<WorkspaceInvitation["deliveryState"]>("not_configured");
  const requestGeneration = useRef(0);

  const refresh = useCallback(async () => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setError("");
    try {
      const result = await getWorkspaceInvitations();
      if (requestGeneration.current === generation) setItems(result.items);
    } catch (cause) {
      if (requestGeneration.current === generation) {
        setError(cause instanceof Error ? cause.message : "Workspace invitations could not be loaded.");
      }
    } finally {
      if (requestGeneration.current === generation) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) {
      requestGeneration.current += 1;
      setItems([]);
      setLoading(false);
      setError("");
      setInviteLink("");
      return;
    }
    void refresh();
    return () => {
      requestGeneration.current += 1;
    };
  }, [authenticated, refresh]);

  async function submitInvitation() {
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid recipient email address.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    setInviteLink("");
    try {
      const created = await createWorkspaceInvitation({
        email: normalizedEmail,
        role,
        expiresInSeconds: 86_400,
      });
      const link = `${window.location.origin}/#/invite?token=${encodeURIComponent(created.invitationToken)}`;
      setInviteLink(link);
      setDeliveryState(created.deliveryState);
      setEmail("");
      setNotice("Invitation created. The single-use token is shown only in this browser session.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workspace invitation could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeInvitation(invitationId: string) {
    setRevokingId(invitationId);
    setError("");
    setNotice("");
    try {
      await revokeWorkspaceInvitation(invitationId);
      setNotice("Invitation revoked. Its token can no longer be accepted.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workspace invitation could not be revoked.");
    } finally {
      setRevokingId(null);
    }
  }

  async function copyInviteLink() {
    if (!inviteLink) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteLink);
        setNotice("Single-use invitation link copied.");
      } else {
        setNotice("Select the invitation link and copy it manually.");
      }
    } catch {
      setNotice("Clipboard access was unavailable. Select the invitation link and copy it manually.");
    }
  }

  return (
    <div className="workspace-members">
      <div className="panel-heading">
        <div>
          <h2>Workspace members</h2>
          <p>Invite people into the currently selected workspace with least-privilege roles.</p>
        </div>
        <span className="subtle-tag">MongoDB · audited</span>
      </div>
      {!authenticated ? (
        <div className="empty-state compact" role="status">
          Sign in to manage workspace membership.
        </div>
      ) : (
        <>
          <div className="configuration-variable-grid">
            <label>
              Recipient email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                autoComplete="email"
                placeholder="member@example.com"
                disabled={busy}
              />
            </label>
            <label>
              Workspace role
              <select
                value={role}
                onChange={(event) => setRole(event.target.value as WorkspaceInvitation["role"])}
                disabled={busy}
              >
                <option value="workspace_viewer">Viewer · read-only</option>
                <option value="workspace_member">Member · standard access</option>
                <option value="workspace_admin">Administrator · manage members</option>
              </select>
            </label>
          </div>
          <div className="configuration-sync-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => void submitInvitation()}
              disabled={busy || email.trim().length < 3}
            >
              {busy ? "Creating invitation…" : "Create one-day invitation"}
            </button>
          </div>
          {inviteLink && (
            <div className="notice" role="status">
              <strong>Invitation link — copy and send securely</strong>
              <p>
                This link contains a single-use bearer token. It is not emailed automatically and is not
                stored in the invitation list.
              </p>
              <input
                aria-label="Single-use workspace invitation link"
                readOnly
                value={inviteLink}
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="configuration-sync-actions">
                <button type="button" className="primary-button" onClick={() => void copyInviteLink()}>
                  Copy invitation link
                </button>
              </div>
              <p>
                Delivery status: {deliveryState}. Revoke the invitation if it was sent to the wrong recipient.
              </p>
            </div>
          )}
          <div className="panel table-panel">
            <div className="panel-heading">
              <div>
                <h3>Pending invitations</h3>
                <p>Only pending invitations for the selected workspace are listed.</p>
              </div>
              <span className="subtle-tag">{loading ? "Loading…" : `${items.length} pending`}</span>
            </div>
            {items.length > 0 ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Expires</th>
                      <th>Delivery</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.invitationId}>
                        <td>{item.email}</td>
                        <td>{item.role.replace("workspace_", "")}</td>
                        <td>{new Date(item.expiresAt).toLocaleString()}</td>
                        <td>{item.deliveryState}</td>
                        <td>
                          <button
                            type="button"
                            className="row-action"
                            onClick={() => void revokeInvitation(item.invitationId)}
                            disabled={revokingId !== null}
                          >
                            {revokingId === item.invitationId ? "Revoking…" : "Revoke"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state compact">
                {loading ? "Loading invitations…" : "No pending invitations in this workspace."}
              </div>
            )}
          </div>
          {notice && (
            <div className="notice notice-success" role="status">
              {notice}
            </div>
          )}
          {error && (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          )}
        </>
      )}
    </div>
  );
}
