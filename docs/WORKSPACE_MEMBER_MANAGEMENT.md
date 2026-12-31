# Workspace member management

## Current capability

Workspace membership resolution and selection are server-authoritative. The MongoDB workspace member store adds transactional administration of memberships for identities that have already completed trusted OIDC onboarding.

The store supports listing persisted members in one tenant/workspace; assigning an existing active identity the workspace_admin, workspace_member, or workspace_viewer role; suspending or revoking a membership; and reactivating a previously inactive membership only through the governed assignment operation.

## Security boundary

It does not create identity-provider accounts, infer an identity from a browser-supplied email address, or send invitations. Callers must enforce workspace-scoped authorization and derive tenant, workspace and actor IDs from the authenticated request context. Never expose the store directly to browser input.

## Remaining production work

A complete member-facing onboarding experience additionally needs an invitation lifecycle integrated with the configured OIDC provider and a trusted email delivery service: create expiring single-use invitation tokens, store only token hashes, verify the authenticated email claim and issuer at acceptance, consume the token atomically, and audit every transition. Until connected, only pre-provisioned identities can be assigned. Do not describe email invitations as operational.