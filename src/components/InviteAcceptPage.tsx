import { useEffect, useState } from "react";

interface InviteAcceptPageProps {
  token: string | null;
}

function apiOrigin(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, "") ?? "";
  return configured && configured !== "same-origin" ? configured : "";
}

export function InviteAcceptPage({ token }: InviteAcceptPageProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (token) {
      // The token is carried in the URL fragment (never sent in the HTTP request line).
      // Remove it from the visible address/history as soon as the page has captured it.
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#/invite`);
    }
  }, [token]);

  async function continueToSignIn() {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${apiOrigin()}/v1/auth/oidc/start`, {
        method: "POST",
        mode: "cors",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ invitationToken: token }),
      });
      let body: { authorizationUrl?: unknown; error?: { message?: unknown } };
      try {
        body = await response.json();
      } catch {
        throw new Error("The sign-in service returned an invalid response.");
      }
      if (!response.ok || typeof body.authorizationUrl !== "string") {
        throw new Error(
          typeof body.error?.message === "string"
            ? body.error.message
            : "The invitation could not be verified. Ask a workspace administrator for a new link.",
        );
      }
      const authorizationUrl = new URL(body.authorizationUrl);
      if (
        authorizationUrl.protocol !== "https:" ||
        authorizationUrl.username ||
        authorizationUrl.password ||
        authorizationUrl.hash
      ) {
        throw new Error("The identity provider redirect is not trusted.");
      }
      window.location.assign(authorizationUrl.toString());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invitation sign-in could not be started.");
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="page-content">
        <div className="page-heading">
          <div>
            <div className="eyebrow">ODEI QUANT · WORKSPACE ACCESS</div>
            <h1>Accept workspace invitation</h1>
            <p>Verify your identity with the configured OIDC provider to join the invited workspace.</p>
          </div>
        </div>
        <div className="panel">
          {!token ? (
            <div className="notice notice-error" role="alert">
              This invitation link is missing a valid token. Ask the workspace administrator to issue a new
              link.
            </div>
          ) : (
            <>
              <div className="notice">
                <strong>Single-use invitation</strong>
                <p>
                  The invitation is bound to the recipient email and identity-provider issuer. You must sign
                  in with that verified email. The token is removed from the address bar and is never placed
                  in the identity-provider redirect URL.
                </p>
              </div>
              <div className="configuration-sync-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => void continueToSignIn()}
                  disabled={busy}
                >
                  {busy ? "Connecting to identity provider…" : "Continue to secure sign-in"}
                </button>
              </div>
              {error && (
                <div className="notice notice-error" role="alert">
                  {error}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
