# Workspace member management

## Membership model

MongoDB is the native authoritative store for workspace membership and the identity/workspace control-plane services in this branch. Membership is tenant- and workspace-scoped. The supported roles are:

- `workspace_admin`: manage workspace invitations and membership.
- `workspace_member`: standard workspace access.
- `workspace_viewer`: read-only workspace access.

The MongoDB member store supports listing persisted members, assigning an existing active identity, suspending or revoking a membership, and reactivating an inactive membership only through the governed assignment operation. The store is not exposed directly to browser input.

## OIDC identity and session binding

The MongoDB OIDC login composition now:

- Resolves existing identities by the exact `externalIssuer + externalSubject` pair.
- Carries the OIDC `email`, `email_verified` and display-name claims after ID-token verification.
- Encrypts one-time OIDC transaction state with AES-256-GCM and context-bound additional authenticated data.
- Reads the OIDC client secret and state-encryption key only from server environment variables.
- Creates MongoDB browser sessions bound to the exact issuer and subject, with hashed CSRF tokens, revocation and transaction-bound audit.
- Rejects an unmapped identity unless an encrypted invitation digest is present in the consumed OIDC transaction.

Existing MongoDB administrator records must have the correct `externalIssuer` value before they can authenticate. A controlled, reviewed issuer-backfill migration for legacy records is still required; no issuer is inferred or silently assigned.

## Invitation lifecycle

The MongoDB invitation store and authenticated API now provide:

- Workspace-admin-only create, list and revoke operations.
- 32-byte random URL-safe tokens; only SHA-256 token digests are persisted.
- Exact issuer and verified recipient-email matching.
- Workspace role scope, one-hour to seven-day expiry, stale-pending expiry and replay prevention.
- Atomic transaction-based invitation consumption, identity provisioning where needed, membership activation and audit.
- OIDC callback acceptance using the pre-hashed invitation digest from encrypted transaction state.
- A POST-based OIDC start endpoint that receives the raw invitation token in the request body, never in the request URL or identity-provider redirect.

The Workspace Members configuration panel can create a one-day invitation, show a one-time invitation link, list pending invitations and revoke them. The `/#/invite?token=…` page removes the token from the visible address/history and posts it to the same-origin API before redirecting to the configured identity provider.

## Delivery and production status

<badge>Not fully operational</badge>

- Email delivery, resend and delivery-status callbacks are not configured. The current UI provides a copy-link workflow; it does not claim that an email was sent.
- The current panel manages pending invitations; active-member listing, suspension/revocation controls and session invalidation on membership changes still need authenticated API/UI integration.
- Production OIDC and MongoDB environment variables are not configured in Vercel. No live production member onboarding is verified.
- The latest feature branch has passing Vite CI and browser E2E checkpoints, but the latest code could not be preview-deployed because the Vercel deployment API returned HTTP 402 rate/quota exhaustion.
- The production deployment remains on the older `main` build, where the last probes returned SPA HTML instead of JSON for `/v1/health` and `/v1/ready`.

## Remaining acceptance work

1. Configure the approved OIDC issuer, client, callback URL, required MFA claims, client secret, AES-256-GCM state key and trusted browser origins in server-only Vercel environments.
2. Provision/verify the production MongoDB cluster, database, indexes, backups, restore and failover.
3. Review and apply the legacy administrator issuer-backfill migration.
4. Configure a trusted email delivery provider, signed delivery webhooks, resend and bounce/failure handling.
5. Expose active member list, role changes, suspension and revocation endpoints; invalidate active sessions and workspace selections when membership is suspended or revoked.
6. Add authenticated production browser-to-API smoke tests, tenant-isolation tests and invitation expiry/replay/concurrency tests.
7. Promote only after a fresh Vercel preview returns JSON health/readiness and all authenticated acceptance tests pass.

Do not describe workspace member access as fully operational until the configured identity provider, MongoDB runtime, delivery channel, member-management UI and production browser-to-server flow have all passed these gates.
