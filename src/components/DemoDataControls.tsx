import { useState } from "react";
import { requestDemoDataOperation, type DemoDataAction, type DemoDataset } from "../lib/adminApi";

interface DemoDataControlsProps {
  rows: readonly DemoDataset[];
  canManage: boolean;
  canRemove: boolean;
  onChanged: () => Promise<void>;
}

type BulkAction = Extract<DemoDataAction, "enable" | "disable" | "show" | "hide">;

function newIdempotencyKey() {
  const key = globalThis.crypto?.randomUUID?.();
  if (!key) throw new Error("A secure operation key could not be generated in this browser.");
  return key;
}

export function DemoDataControls({ rows, canManage, canRemove, onChanged }: DemoDataControlsProps) {
  const [reason, setReason] = useState("");
  const [confirmations, setConfirmations] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(action: BulkAction, row: DemoDataset) {
    await requestDemoDataOperation(
      {
        action,
        scopeId: row.scopeId,
        datasetId: row.id,
        changeReason: reason,
      },
      newIdempotencyKey(),
    );
  }

  async function runBulk(action: BulkAction) {
    if (reason.trim().length < 10) {
      setError("Enter a change reason of at least 10 characters.");
      return;
    }
    const targets = rows.filter((row) => {
      if (["seeding", "resetting", "removing"].includes(row.state)) return false;
      if (action === "show" || action === "hide") return row.state !== "disabled";
      return true;
    });
    if (targets.length === 0) {
      setNotice("There are no eligible registered datasets for this action.");
      setError("");
      return;
    }
    setBusy(action);
    setError("");
    setNotice("");
    let succeeded = 0;
    let failure = "";
    try {
      for (const row of targets) {
        try {
          await submit(action, row);
          succeeded += 1;
        } catch (cause) {
          failure = cause instanceof Error ? cause.message : "The operation failed.";
          break;
        }
      }
      if (failure) {
        setError(
          `${succeeded} of ${targets.length} dataset operations succeeded before the next operation failed: ${failure}`,
        );
      } else {
        setNotice(`${succeeded} dataset operation(s) were accepted.`);
      }
      try {
        await onChanged();
        if (!failure) {
          setNotice(
            `${succeeded} dataset operation(s) were accepted and the authoritative inventory was refreshed.`,
          );
        }
      } catch {
        const refreshMessage =
          " The authoritative inventory could not be refreshed; refresh the page before retrying.";
        if (failure) setError((current) => current + refreshMessage);
        else
          setNotice(
            `${succeeded} dataset operation(s) were accepted, but the inventory refresh failed.${refreshMessage}`,
          );
      }
    } finally {
      setBusy(null);
    }
  }

  async function runFixtureAction(action: "seed" | "reset", row: DemoDataset) {
    if (!row.supportedActions.includes(action)) {
      setError(`The registered fixture provider does not support ${action} for this dataset.`);
      return;
    }
    if (reason.trim().length < 10) {
      setError("Enter a change reason of at least 10 characters.");
      return;
    }
    setBusy(`${action}:${row.id}`);
    setError("");
    setNotice("");
    try {
      const result = await requestDemoDataOperation(
        {
          action,
          scopeId: row.scopeId,
          datasetId: row.id,
          changeReason: reason,
        },
        newIdempotencyKey(),
      );
      setNotice(
        `Dataset ${action} request accepted. Operation ${result.operationId} state: ${result.state}.`,
      );
      try {
        await onChanged();
      } catch {
        setNotice(
          `Dataset ${action} request accepted. Operation ${result.operationId} state: ${result.state}. The inventory refresh failed; refresh the page before retrying.`,
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Dataset ${action} failed.`);
    } finally {
      setBusy(null);
    }
  }

  async function removeDataset(row: DemoDataset) {
    if (!row.supportedActions.includes("remove")) {
      setError("A trusted cleanup provider is required before this dataset can be removed.");
      return;
    }
    if (reason.trim().length < 10) {
      setError("Enter a change reason of at least 10 characters.");
      return;
    }
    if (confirmations[row.id] !== `REMOVE ${row.id}`) {
      setError("Dataset removal requires the exact confirmation phrase.");
      return;
    }
    setBusy(row.id);
    setError("");
    setNotice("");
    try {
      const result = await requestDemoDataOperation(
        {
          action: "remove",
          scopeId: row.scopeId,
          datasetId: row.id,
          confirmation: confirmations[row.id],
          changeReason: reason,
        },
        newIdempotencyKey(),
      );
      setConfirmations((current) => ({ ...current, [row.id]: "" }));
      setNotice(`Dataset removal request accepted. Operation ${result.operationId} state: ${result.state}.`);
      try {
        await onChanged();
      } catch {
        setNotice(
          `Dataset removal request accepted. Operation ${result.operationId} state: ${result.state}. The inventory refresh failed; refresh the page before retrying.`,
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Dataset removal failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="demo-data-controls">
      <div className="demo-control-reason">
        <label htmlFor="demo-operation-reason">Reason for governed operation</label>
        <textarea
          id="demo-operation-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={10}
          maxLength={500}
          rows={2}
          placeholder="Explain why this synthetic dataset change is required."
        />
      </div>
      {canManage && (
        <div className="demo-control-actions">
          <button
            type="button"
            onClick={() => void runBulk("enable")}
            disabled={busy !== null || rows.length === 0}
          >
            {busy === "enable" ? "Enabling…" : "Turn ON all"}
          </button>
          <button
            type="button"
            onClick={() => void runBulk("disable")}
            disabled={busy !== null || rows.length === 0}
          >
            {busy === "disable" ? "Disabling…" : "Turn OFF all"}
          </button>
          <button
            type="button"
            onClick={() => void runBulk("show")}
            disabled={busy !== null || rows.length === 0}
          >
            {busy === "show" ? "Showing…" : "Show all"}
          </button>
          <button
            type="button"
            onClick={() => void runBulk("hide")}
            disabled={busy !== null || rows.length === 0}
          >
            {busy === "hide" ? "Hiding…" : "Hide all"}
          </button>
        </div>
      )}
      {!canManage && !canRemove && (
        <div className="notice" role="note">
          This session has read-only demo-data access. No lifecycle mutation permission is assigned.
        </div>
      )}
      {rows.every(
        (row) => !row.supportedActions.includes("seed") && !row.supportedActions.includes("reset"),
      ) && (
        <div className="notice" role="note">
          Seed and reset remain unavailable until a synthetic fixture provider is configured. These controls
          will not claim that test records were created or reset when no fixture engine exists.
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
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>DATASET</th>
              <th>SCOPE</th>
              <th>STATE</th>
              {canManage && <th>FIXTURE DATA</th>}
              {canRemove && <th>REMOVE</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <span className="module-id">{row.id}</span>
                  <small>
                    {row.createdAt
                      ? new Date(row.createdAt).toLocaleString()
                      : "Registered synthetic dataset"}
                  </small>
                </td>
                <td>{row.scopeId}</td>
                <td>
                  {row.state}
                  <small>
                    {row.providerKey === "unconfigured"
                      ? "Cleanup provider not configured"
                      : `Fixture provider: ${row.providerKey}`}
                  </small>
                </td>
                {canManage && (
                  <td>
                    <div className="demo-remove-control">
                      {row.supportedActions.includes("seed") && (
                        <button
                          type="button"
                          onClick={() => void runFixtureAction("seed", row)}
                          disabled={busy !== null || ["seeding", "resetting", "removing"].includes(row.state)}
                        >
                          {busy === `seed:${row.id}` ? "Seeding…" : "Seed"}
                        </button>
                      )}
                      {row.supportedActions.includes("reset") && (
                        <button
                          type="button"
                          onClick={() => void runFixtureAction("reset", row)}
                          disabled={busy !== null || ["seeding", "resetting", "removing"].includes(row.state)}
                        >
                          {busy === `reset:${row.id}` ? "Resetting…" : "Reset"}
                        </button>
                      )}
                    </div>
                  </td>
                )}
                {canRemove && (
                  <td>
                    <div className="demo-remove-control">
                      <input
                        aria-label={`Confirm removal of ${row.id}`}
                        value={confirmations[row.id] ?? ""}
                        onChange={(event) =>
                          setConfirmations((current) => ({ ...current, [row.id]: event.target.value }))
                        }
                        placeholder={`REMOVE ${row.id}`}
                        disabled={busy !== null}
                      />
                      <button
                        type="button"
                        onClick={() => void removeDataset(row)}
                        disabled={
                          busy !== null ||
                          !row.supportedActions.includes("remove") ||
                          ["seeding", "resetting", "removing"].includes(row.state) ||
                          confirmations[row.id] !== `REMOVE ${row.id}`
                        }
                      >
                        {busy === row.id ? "Removing…" : "Remove"}
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
