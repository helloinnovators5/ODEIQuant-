import { useState } from "react";
import { requestConfigurationVariableChange, type EnvironmentVariableMetadata } from "../lib/adminApi";

interface ConfigurationVariableRequestProps {
  onSubmitted: () => Promise<void>;
}

export function ConfigurationVariableRequest({ onSubmitted }: ConfigurationVariableRequestProps) {
  const [variableName, setVariableName] = useState("");
  const [classification, setClassification] =
    useState<EnvironmentVariableMetadata["classification"]>("secret");
  const [scope, setScope] = useState("admin-api");
  const [environment, setEnvironment] = useState<EnvironmentVariableMetadata["environment"]>("preview");
  const [secretReference, setSecretReference] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
      const result = await requestConfigurationVariableChange(
        {
          variableName: variableName.trim(),
          classification,
          scope: scope.trim(),
          environment,
          secretReference: secretReference.trim(),
          changeReason,
        },
        idempotencyKey,
      );
      setVariableName("");
      setSecretReference("");
      setChangeReason("");
      setNotice(
        `Change request ${result.operationId} was recorded. After independent approval, MAC metadata will update; no Vercel environment was changed.`,
      );
      try {
        await onSubmitted();
      } catch {
        setNotice(
          `Change request ${result.operationId} was recorded, but the inventory refresh failed. Refresh the page before retrying. No Vercel environment was changed.`,
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Configuration variable request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="configuration-variable-request" className="configuration-variable-request">
      <div className="panel-heading">
        <div>
          <h3>Register or update a variable</h3>
          <p>MAC stores metadata and an opaque secret reference, never the secret value.</p>
        </div>
      </div>
      <div className="configuration-variable-grid">
        <label>
          Variable name
          <input
            value={variableName}
            onChange={(event) => setVariableName(event.target.value.toUpperCase())}
            maxLength={128}
            placeholder="API_ENDPOINT"
          />
        </label>
        <label>
          Classification
          <select
            value={classification}
            onChange={(event) =>
              setClassification(event.target.value as EnvironmentVariableMetadata["classification"])
            }
          >
            <option value="public">Public</option>
            <option value="internal">Internal</option>
            <option value="confidential">Confidential</option>
            <option value="secret">Secret</option>
          </select>
        </label>
        <label>
          Scope
          <input
            value={scope}
            onChange={(event) => setScope(event.target.value)}
            maxLength={200}
            placeholder="admin-api"
          />
        </label>
        <label>
          Environment
          <select
            value={environment}
            onChange={(event) =>
              setEnvironment(event.target.value as EnvironmentVariableMetadata["environment"])
            }
          >
            <option value="development">Development</option>
            <option value="preview">Preview</option>
            <option value="production">Production</option>
          </select>
        </label>
        <label className="configuration-variable-secret">
          Secret-manager reference
          <input
            value={secretReference}
            onChange={(event) => setSecretReference(event.target.value)}
            maxLength={500}
            placeholder="secret://odei/preview/api-endpoint"
          />
        </label>
        <label className="configuration-variable-reason">
          Change reason
          <textarea
            value={changeReason}
            onChange={(event) => setChangeReason(event.target.value)}
            minLength={10}
            maxLength={500}
            rows={2}
            placeholder="Explain why this variable metadata needs to change."
          />
        </label>
      </div>
      <div className="configuration-sync-actions">
        <button
          type="button"
          className="primary-button"
          onClick={() => void submit()}
          disabled={
            busy ||
            !/^[A-Z][A-Z0-9_]{1,127}$/.test(variableName.trim()) ||
            scope.trim().length < 1 ||
            !/^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/.test(secretReference.trim()) ||
            changeReason.trim().length < 10
          }
        >
          {busy ? "Submitting…" : "Submit metadata change for approval"}
        </button>
      </div>
      <div className="notice" role="note">
        Approved requests update the MAC metadata registry and reset sync status to not-synced. The supervised\n        Vercel worker is implemented but is not deployed or configured against a linked ODEI project yet.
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
