import { useState } from "react";
import {
  cancelChangeRequest,
  createChangeRequest,
  decideChangeRequest,
  type ChangeRequestSummary,
} from "../lib/adminApi";

interface ApprovalQueueProps {
  rows: ChangeRequestSummary[] | null;
  canRead: boolean;
  canCreate: boolean;
  canDecide: boolean;
  canCancel: boolean;
  onChanged: () => Promise<void>;
}

export function ApprovalQueue({
  rows,
  canRead,
  canCreate,
  canDecide,
  canCancel,
  onChanged,
}: ApprovalQueueProps) {
  const [operation, setOperation] = useState("environment_variable.sync");
  const [targetReference, setTargetReference] = useState("vercel:project:preview");
  const [changeReason, setChangeReason] = useState("");
  const [payloadText, setPayloadText] = useState('{"environment":"preview","variableReferences":[]}');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice("The server accepted the operation. Refreshing the queue…");
      try {
        await onChanged();
        setNotice("The server accepted the operation. The queue has been refreshed.");
      } catch {
        setNotice(
          "The server accepted the operation, but the queue could not be refreshed. Refresh the page before retrying.",
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The operation could not be completed.");
    } finally {
      setBusy(null);
    }
  }

  function requestChange() {
    let payload: unknown;
    try {
      payload = JSON.parse(payloadText);
    } catch {
      setError("Payload must be valid JSON.");
      return;
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      setError("Payload must be a JSON object.");
      return;
    }
    void run("create", async () => {
      await createChangeRequest({
        operation,
        targetReference,
        changeReason,
        payload: payload as Record<string, unknown>,
      });
      setChangeReason("");
    });
  }

  return (
    <div className="approval-workflows">
      {canCreate && (
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2>Submit a governed change request</h2>
              <p>Requests are recorded for independent review. Submission never executes the operation.</p>
            </div>
          </div>
          <div className="form-grid">
            <label>
              Operation identifier
              <input
                value={operation}
                onChange={(event) => setOperation(event.target.value)}
                maxLength={128}
              />
            </label>
            <label>
              Target reference
              <input
                value={targetReference}
                onChange={(event) => setTargetReference(event.target.value)}
                maxLength={500}
              />
            </label>
            <label className="form-field-wide">
              Change reason
              <textarea
                value={changeReason}
                onChange={(event) => setChangeReason(event.target.value)}
                minLength={10}
                maxLength={500}
                rows={2}
              />
            </label>
            <label className="form-field-wide">
              Non-secret request payload (JSON)
              <textarea
                value={payloadText}
                onChange={(event) => setPayloadText(event.target.value)}
                rows={4}
                spellCheck={false}
              />
            </label>
          </div>
          <div className="panel-actions">
            <button type="button" className="primary-button" onClick={requestChange} disabled={busy !== null}>
              {busy === "create" ? "Submitting…" : "Submit for approval"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="notice notice-success" role="status">
          {notice}
        </div>
      )}

      {canRead && rows !== null ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>REQUEST</th>
                <th>OPERATION</th>
                <th>TARGET</th>
                <th>STATE</th>
                <th>APPROVALS</th>
                <th>GOVERNANCE ACTION</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const reason = reasons[item.id] ?? "";
                const pending = item.state === "awaiting-approval";
                return (
                  <tr key={item.id}>
                    <td>
                      <span className="module-id">{item.id}</span>
                      <strong>{item.changeReason}</strong>
                      <small>{new Date(item.createdAt).toLocaleString()}</small>
                    </td>
                    <td>{item.operation}</td>
                    <td>{item.targetReference}</td>
                    <td>{item.state}</td>
                    <td>{item.approvalCount}</td>
                    <td>
                      {pending ? (
                        <div className="approval-row-actions">
                          <label>
                            Decision / cancellation reason
                            <input
                              aria-label={`Reason for request ${item.id}`}
                              value={reason}
                              maxLength={500}
                              onChange={(event) =>
                                setReasons((current) => ({ ...current, [item.id]: event.target.value }))
                              }
                              placeholder="Explain this decision"
                            />
                          </label>
                          <div className="panel-actions">
                            {canDecide && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void run(item.id, () => decideChangeRequest(item.id, "approved", reason))
                                  }
                                  disabled={busy !== null || reason.trim().length < 3}
                                >
                                  {busy === item.id ? "Working…" : "Approve"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void run(item.id, () => decideChangeRequest(item.id, "rejected", reason))
                                  }
                                  disabled={busy !== null || reason.trim().length < 3}
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() =>
                                  void run(`${item.id}:cancel`, () => cancelChangeRequest(item.id, reason))
                                }
                                disabled={busy !== null || reason.trim().length < 3}
                              >
                                Cancel
                              </button>
                            )}
                            {!canDecide && !canCancel && (
                              <span>Read-only: no decision or cancellation grant.</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span>Terminal / approved state — no further action</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state compact">
          <strong>{canRead ? "Approval queue unavailable" : "Queue details are not available"}</strong>
          <p>
            {canRead
              ? "The server did not return the authoritative change-request queue. Retry after the service recovers."
              : "Your server-assigned permissions do not include change-request queue read access."}
          </p>
        </div>
      )}
    </div>
  );
}
