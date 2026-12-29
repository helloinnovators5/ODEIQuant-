import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  getDeveloperApiKeys,
  getWooCommerceStores,
  issueDeveloperApiKey,
  registerWooCommerceStore,
  revokeDeveloperApiKey,
  rotateDeveloperApiKey,
  setWooCommerceStoreStatus,
  type DeveloperApiKey,
  type WooCommerceStore,
} from "../lib/adminApi";

interface IntegrationsProps {
  canReadDeveloperKeys: boolean;
  canManageDeveloperKeys: boolean;
  canReadWooCommerce: boolean;
  canManageWooCommerce: boolean;
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "The integration request failed. Retry after checking service health.";
}

function formatDate(value: string | null): string {
  if (!value) return "No expiry";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "Invalid date";
}

/** Authenticated integration control plane; secrets are never persisted in browser storage. */
export function Integrations({
  canReadDeveloperKeys,
  canManageDeveloperKeys,
  canReadWooCommerce,
  canManageWooCommerce,
}: IntegrationsProps) {
  const [keys, setKeys] = useState<DeveloperApiKey[]>([]);
  const [stores, setStores] = useState<WooCommerceStore[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [oneTimeSecret, setOneTimeSecret] = useState("");
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [scopesText, setScopesText] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [consumerKeyReference, setConsumerKeyReference] = useState("");
  const [consumerSecretReference, setConsumerSecretReference] = useState("");
  const [webhookSecretReference, setWebhookSecretReference] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [keyResult, storeResult] = await Promise.all([
        canReadDeveloperKeys
          ? getDeveloperApiKeys()
          : Promise.resolve({ items: [] as DeveloperApiKey[] }),
        canReadWooCommerce
          ? getWooCommerceStores()
          : Promise.resolve({ items: [] as WooCommerceStore[] }),
      ]);
      setKeys(keyResult.items);
      setStores(storeResult.items);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [canReadDeveloperKeys, canReadWooCommerce]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleIssueKey = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const scopes = [
      ...new Set(
        scopesText
          .split(",")
          .map((scope) => scope.trim())
          .filter(Boolean),
      ),
    ];
    if (!scopes.length) {
      setError("Enter at least one API scope.");
      return;
    }
    if (scopes.some((scope) => !/^[a-z][a-z0-9:._-]{1,95}$/.test(scope))) {
      setError("Scopes must use lowercase letters, numbers, colon, period, underscore or hyphen.");
      return;
    }
    if (
      expiresAt &&
      (!Number.isFinite(new Date(expiresAt).getTime()) ||
        new Date(expiresAt).getTime() <= Date.now())
    ) {
      setError("The API-key expiry must be a valid future date.");
      return;
    }

    setBusy("issue");
    setError("");
    setNotice("");
    setOneTimeSecret("");
    try {
      const issued = await issueDeveloperApiKey({
        environment,
        scopes,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setOneTimeSecret(issued.secret);
      setNotice("API key created. Copy the secret now; it cannot be retrieved again.");
      setScopesText("");
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy("");
    }
  };

  const handleRotate = async (key: DeveloperApiKey) => {
    if (!window.confirm(`Rotate API key ${key.prefix}? The current key will be replaced.`)) return;
    setBusy(key.id);
    setError("");
    setNotice("");
    setOneTimeSecret("");
    try {
      const rotated = await rotateDeveloperApiKey(key.id);
      setOneTimeSecret(rotated.secret);
      setNotice("API key rotated. Copy the replacement secret now; it cannot be retrieved again.");
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy("");
    }
  };

  const handleRevoke = async (key: DeveloperApiKey) => {
    if (!window.confirm(`Revoke API key ${key.prefix}? This cannot be undone.`)) return;
    setBusy(key.id);
    setError("");
    setNotice("");
    try {
      await revokeDeveloperApiKey(key.id);
      setNotice(`API key ${key.prefix} revoked.`);
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy("");
    }
  };

  const handleRegisterStore = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy("store");
    setError("");
    setNotice("");
    try {
      await registerWooCommerceStore({
        storeUrl: storeUrl.trim(),
        consumerKeyReference: consumerKeyReference.trim(),
        consumerSecretReference: consumerSecretReference.trim(),
        webhookSecretReference: webhookSecretReference.trim(),
      });
      setStoreUrl("");
      setConsumerKeyReference("");
      setConsumerSecretReference("");
      setWebhookSecretReference("");
      setNotice(
        "WooCommerce store registered. Credential values remain in the configured secret provider.",
      );
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy("");
    }
  };

  const handleStoreStatus = async (store: WooCommerceStore) => {
    const nextStatus = store.status === "active" ? "suspended" : "active";
    setBusy(store.id);
    setError("");
    setNotice("");
    try {
      await setWooCommerceStoreStatus(store.id, nextStatus);
      setNotice(`${store.storeUrl} is now ${nextStatus}.`);
      await refresh();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy("");
    }
  };

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(oneTimeSecret);
      setNotice("One-time API key secret copied.");
    } catch {
      setError("Clipboard access failed. Select and copy the one-time secret manually.");
    }
  };

  return (
    <section className="page-content integrations-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">MASTER ADMIN CONSOLE · ECOSYSTEM</div>
          <h1>Developer Platform & Commerce</h1>
          <p>Manage workspace-scoped API credentials and registered WooCommerce stores.</p>
        </div>
        <button
          className="secondary-button"
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="notice">
        <span className="notice-icon">i</span>
        <div>
          <strong>Connected control plane, not a live commerce sync claim</strong>
          <p>
            API-key issuance, rotation and revocation are audited server operations. WooCommerce
            registration stores opaque secret references only. Product/order synchronization,
            webhook delivery health and live provider acceptance remain separate integration gates.
          </p>
        </div>
      </div>

      {error && (
        <div className="notice warning" role="alert">
          <div>
            <strong>Request failed</strong>
            <p>{error}</p>
          </div>
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          <div>
            <strong>Update</strong>
            <p>{notice}</p>
          </div>
        </div>
      )}

      {oneTimeSecret && (
        <div className="panel one-time-secret" role="status">
          <div className="panel-heading">
            <div>
              <h2>One-time API key secret</h2>
              <p>Shown only after successful creation or rotation.</p>
            </div>
          </div>
          <code>{oneTimeSecret}</code>
          <button type="button" className="primary-button" onClick={() => void copySecret()}>
            Copy secret
          </button>
          <p>
            Store it securely now. This value is not saved in browser storage and cannot be fetched
            again.
          </p>
        </div>
      )}

      {canReadDeveloperKeys && (
        <section className="panel integration-panel">
          <div className="panel-heading">
            <div>
              <h2>Developer API keys</h2>
              <p>Workspace-scoped credentials · hashed at rest · one-time secret display</p>
            </div>
            <span className="subtle-tag">{keys.length} keys</span>
          </div>
          {canManageDeveloperKeys && (
            <form className="integration-form" onSubmit={(event) => void handleIssueKey(event)}>
              <label>
                Environment
                <select
                  value={environment}
                  onChange={(event) =>
                    setEnvironment(event.target.value as "sandbox" | "production")
                  }
                >
                  <option value="sandbox">Sandbox</option>
                  <option value="production">Production</option>
                </select>
              </label>
              <label>
                Allowed scopes
                <input
                  value={scopesText}
                  onChange={(event) => setScopesText(event.target.value)}
                  placeholder="workbench:read, market-data:read"
                  required
                />
              </label>
              <label>
                Expiry (optional)
                <input
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(event) => setExpiresAt(event.target.value)}
                />
              </label>
              <button className="primary-button" type="submit" disabled={busy !== ""}>
                {busy === "issue" ? "Creating…" : "Create API key"}
              </button>
            </form>
          )}
          {keys.length === 0 ? (
            <p className="empty-state">No API keys are registered for this workspace.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Credential</th>
                    <th>Environment</th>
                    <th>Scopes</th>
                    <th>Created</th>
                    <th>Expiry</th>
                    <th>Status</th>
                    {canManageDeveloperKeys && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {keys.map((key) => (
                    <tr key={key.id}>
                      <td>
                        <strong>{key.prefix}</strong>
                      </td>
                      <td>{key.environment}</td>
                      <td>{key.scopes.join(", ")}</td>
                      <td>{formatDate(key.createdAt)}</td>
                      <td>{formatDate(key.expiresAt)}</td>
                      <td>
                        {key.revokedAt
                          ? "Revoked"
                          : key.expiresAt && new Date(key.expiresAt).getTime() <= Date.now()
                            ? "Expired"
                            : "Active"}
                      </td>
                      {canManageDeveloperKeys && (
                        <td className="integration-actions">
                          {!key.revokedAt && (
                            <>
                              <button
                                type="button"
                                className="secondary-button"
                                disabled={busy !== ""}
                                onClick={() => void handleRotate(key)}
                              >
                                Rotate
                              </button>
                              <button
                                type="button"
                                className="danger-button"
                                disabled={busy !== ""}
                                onClick={() => void handleRevoke(key)}
                              >
                                Revoke
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!canManageDeveloperKeys && (
            <p className="muted-copy">
              Read-only access. API-key changes require the Developer API-key management grant.
            </p>
          )}
        </section>
      )}

      {canReadWooCommerce && (
        <section className="panel integration-panel">
          <div className="panel-heading">
            <div>
              <h2>WooCommerce stores</h2>
              <p>Allowlisted HTTPS stores · workspace isolation · secret-manager references</p>
            </div>
            <span className="subtle-tag">{stores.length} stores</span>
          </div>
          {canManageWooCommerce && (
            <form className="integration-form commerce-form" onSubmit={(event) => void handleRegisterStore(event)}>
              <label>
                Store URL
                <input
                  type="url"
                  value={storeUrl}
                  onChange={(event) => setStoreUrl(event.target.value)}
                  placeholder="https://store.example.com"
                  required
                />
              </label>
              <label>
                Consumer key reference
                <input
                  value={consumerKeyReference}
                  onChange={(event) => setConsumerKeyReference(event.target.value)}
                  placeholder="vault://commerce/store/key"
                  required
                />
              </label>
              <label>
                Consumer secret reference
                <input
                  value={consumerSecretReference}
                  onChange={(event) => setConsumerSecretReference(event.target.value)}
                  placeholder="vault://commerce/store/secret"
                  required
                />
              </label>
              <label>
                Webhook secret reference
                <input
                  value={webhookSecretReference}
                  onChange={(event) => setWebhookSecretReference(event.target.value)}
                  placeholder="vault://commerce/store/webhook"
                  required
                />
              </label>
              <button className="primary-button" type="submit" disabled={busy !== ""}>
                {busy === "store" ? "Registering…" : "Register store"}
              </button>
            </form>
          )}
          {stores.length === 0 ? (
            <p className="empty-state">No WooCommerce stores are registered for this workspace.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Store</th>
                    <th>Status</th>
                    <th>Last updated</th>
                    {canManageWooCommerce && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {stores.map((store) => (
                    <tr key={store.id}>
                      <td>
                        <strong>{store.storeUrl}</strong>
                        <small className="muted-copy">{store.consumerKeyReference}</small>
                      </td>
                      <td>{store.status}</td>
                      <td>{formatDate(store.updatedAt)}</td>
                      {canManageWooCommerce && (
                        <td>
                          {store.status !== "disconnected" && (
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={busy !== ""}
                              onClick={() => void handleStoreStatus(store)}
                            >
                              {store.status === "active" ? "Suspend" : "Activate"}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!canManageWooCommerce && (
            <p className="muted-copy">
              Read-only access. Store changes require the WooCommerce management grant.
            </p>
          )}
        </section>
      )}

      {!canReadDeveloperKeys && !canReadWooCommerce && (
        <div className="panel">
          <h2>No integration permissions</h2>
          <p>
            Your authenticated workspace has no Developer Platform or WooCommerce read grant. Ask a
            tenant administrator to assign the required access.
          </p>
        </div>
      )}
    </section>
  );
}
