# Workspace member management

## Current capability

Workspace membership resolution and selection are server-authoritative. The MongoDB workspace member store adds transactional administration of memberships for identities that have already completed trusted OIDC onboarding.

The store supports listing persisted members in one tenant/workspace; assigning an existing active identity the workspace_admin, workspace_member, or workspace_viewer role; suspending or revoking a membership; and reactivating a previously inactive membership only through the governed assignment operation.

## Security boundary

It does not create identity-provider accounts, infer an identity from a browser-supplied email address, or send invitations. Callers must enforce workspace-scoped authorization and derive tenant, workspace and actor IDs from the authenticated request context. Never expose the store directly to browser input.

## Remaining production work

A complete member-facing onboarding experience additionally needs an invitation lifecycle integrated with the configured OIDC provider and a trusted email delivery service: create expiring single-use invitation tokens, store only token hashes, verify the authenticated email claim and issuer at acceptance, consume the token atomically, and audit every transition. Until connected, only pre-provisioned identities can be assigned. Do not describe email invitations as operational.

## MongoDB invitation lifecycle storage foundation — 31 December 2026

The Nitro/MongoDB branch adds `server/adapters/mongodb-workspace-invitations.mjs` and composes it into the MongoDB runtime. The store provides:

- Workspace-admin-only invitation creation, listing and revocation.
- 32-byte random URL-safe single-use tokens; only SHA-256 token digests are persisted.
- Exact HTTPS OIDC issuer binding, normalized recipient email and role scope.
- One-hour to seven-day expiry, stale-pending invite expiry, and atomic transaction-based acceptance.
- Acceptance only from a verified OIDC identity whose issuer and verified email match the invitation.
- Atomic identity provisioning (when no existing subject identity is present), membership activation and token consumption; replay is rejected.
- Audit events in the same MongoDB transaction.

**Not yet operational end-to-end:** the store is not yet exposed through authenticated HTTP endpoints or a dashboard Members screen; there is no configured email-delivery provider or invite resend worker. The one-time token is returned to the trusted caller for a future delivery/copy-link workflow and is never stored in plaintext. Do not claim workspace onboarding is complete until API/UI integration, verified OIDC callback acceptance, email delivery, session invalidation on membership changes, tenant-isolation tests and authenticated browser E2E pass.

## Authenticated invitation API and dashboard UI — 31 December 2026

The Nitro/MongoDB branch now adds:

- `GET /v1/auth/workspace-invitations` to list pending invitations for the currently selected workspace.
- `POST /v1/auth/workspace-invitations` to create an invitation; the server derives tenant, workspace, actor and OIDC issuer from the authenticated session, requires `workspace_admin`, and returns the raw token once only.
- `DELETE /v1/auth/workspace-invitations/:id` to revoke an invitation; mutations require CSRF validation.
- A MAC Configuration → Workspace members tab with recipient, least-privilege role, pending invitation inventory, one-time link copy and revocation.
- An invitation acceptance page using a URL fragment, clearing it from browser history and sending the token only in the POST body to OIDC start.

**Important delivery limitation:** no trusted email sender is configured. The UI reports `not_configured` and exposes a one-time link for manual secure delivery; it does not claim that an email was sent. End-to-end onboarding remains gated on a live Atlas connection, KMS state-encryption secret, OIDC provider configuration, verified callback tests and production authenticated smoke tests.
