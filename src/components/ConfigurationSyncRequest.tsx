import { useState } from "react";
import { requestVercelConfigurationSync, type EnvironmentVariableMetadata } from "../lib/adminApi";

interface ConfigurationSyncRequestProps {
  rows: readonly EnvironmentVariableMetadata[];
  onSubmitted: () => Promise<void>;
}

export function ConfigurationSyncRequest({ rows, onSubmitted }: ConfigurationSyncRequestProps) {
  const [targetId, setTargetId] = useState("");
  const [environment, setEnvironment] = useState<"development" | "preview">("preview");
  const [selectedReferences, setSelectedReferences] = useState<string[]>([]);
  const [changeReason, setChangeReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const eligibleRows = rows.filter(
    (row) =>
      row.environment === environment &&
      ["secret://", "kms://", "vault://"].some((prefix) => row.secretReference.startsWith(prefix)),
  );

  function toggleReference(reference: string, checked: boolean) {
    setSelectedReferences((current) =>
      checked
        ? current.includes(reference)
          ? current
          : [...current, reference]
        : current.filter((item) => item !== reference),
    );
  }

  async function submit() {
    const idempotencyKey = globalThis.crypto?.randomUUID?.();
    if (!idempotencyKey) {
      setError("A secure request key could not be generated in this browser.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await requestVercelConfigurationSync(
        {
          targetId: targetId.trim(),
          environment,
          variableReferences: selectedReferences,
          changeReason,
        },
        idempotencyKey,
      );
      setSelectedReferences([]);
      setChangeReason("");
      setNotice(
        `Approval request ${result.operationId} was recorded. No Vercel environment was changed by this request.`,
      );
      try {
        await onSubmitted();
      } catch {
        setNotice(
          `Approval request ${result.operationId} was recorded, but the inventory refresh failed. Refresh the page before retrying. No Vercel environment was changed.`,
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Configuration sync request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="configuration-sync-request">
      <div className="panel-heading">
        <div>
          <h3>Request a Vercel sync approval</h3>
          <p>
            Only opaque secret-manager references are sent. Plaintext values never enter this browser
            workflow.
          </p>
        </div>
      </div>
      <div className="configuration-sync-grid">
        <label>
          Vercel project ID
          <input
            value={targetId}
            onChange={(event) => setTargetId(event.target.value)}
            maxLength={160}
            placeholder="prj_…"
          />
        </label>
        <label>
          Target environment
          <select
            value={environment}
            onChange={(event) => {
              setEnvironment(event.target.value as "development" | "preview");
              setSelectedReferences([]);
            }}
          >
            <option value="development">Development</option>
            <option value="preview">Preview</option>
          </select>
        </label>
        <label className="configuration-sync-reason">
          Change reason
          <textarea
            value={changeReason}
            onChange={(event) => setChangeReason(event.target.value)}
            minLength={10}
            maxLength={500}
            rows={2}
            placeholder="Explain why this environment sync is required."
          />
        </label>
      </div>
      <div className="configuration-reference-list">
        <div className="configuration-reference-heading">
          <strong>Secret references for {environment}</strong>
          <span>{selectedReferences.length} selected</span>
        </div>
        {eligibleRows.length > 0 ? (
          eligibleRows.map((row) => (
            <label
              className="configuration-reference"
              key={`${row.name}:${row.scope}:${row.secretReference}`}
            >
              <input
                type="checkbox"
                checked={selectedReferences.includes(row.secretReference)}
                onChange={(event) => toggleReference(row.secretReference, event.target.checked)}
              />
              <span>
                <strong>{row.name}</strong>
                <small>
                  {row.scope} · {row.classification} · {row.syncState}
                </small>
              </span>
            </label>
          ))
        ) : (
          <p className="configuration-sync-empty">
            No opaque secret references are registered for this environment.
          </p>
        )}
      </div>
      <div className="configuration-sync-actions">
        <button
          type="button"
          className="primary-button"
          onClick={() => void submit()}
          disabled={
            busy ||
            !/^[A-Za-z0-9_-]{1,160}$/.test(targetId.trim()) ||
            selectedReferences.length === 0 ||
            changeReason.trim().length < 10
          }
        >
          {busy ? "Submitting…" : "Submit for independent approval"}
        </button>
      </div>
      <div className="notice" role="note">
        The project ID must be present in the server-side VERCEL_ALLOWED_PROJECT_IDS allowlist. The supervised\n        Vault-to-Vercel worker and KV v2 resolver are implemented, but actual execution requires a linked\n        project, configured credentials and a deployed worker. Production and KMS references remain\n        unsupported.
      </div>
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
    </div>
  );
}
