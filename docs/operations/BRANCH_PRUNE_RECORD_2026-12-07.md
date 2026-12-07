# Branch prune record — 2026-12-07

**Status:** executed. 61 remote heads deleted, 19 kept, 81 → 20 heads
(including `main`). Every deleted branch had a **merged** pull request and its
tip SHA still equalled the PR head SHA at the moment of deletion, so no branch
carried work that was not already in `main`.

**Verified after execution:** `git ls-remote --heads origin | wc -l` → 20, and
the local tracking refs were re-fetched with the full `refs/heads/*` refspec to
match (see §Watch-outs).

## Authorisation and the one deviation from the runbook

`BRANCH_PRUNE_RUNBOOK.md` §2.1 requires dual control: one person produces the
list, a different person approves it in writing. That precondition was **not**
met. The repository has a single maintainer, and the owner authorised the prune
directly ("autonomously fix all ... 81 branches"). The deviation is recorded here
rather than papered over, and the compensating control is the recovery handle
below: every deleted tip SHA is listed, and `main` contains the merged change
each branch introduced.

## Method

1. `git fetch --unshallow` and an explicit `+refs/heads/*` refspec fetch. The
   clone is single-branch (`+refs/heads/main:refs/remotes/origin/main`), so
   `git remote prune origin` does **not** touch any other ref — see §Watch-outs.
2. Classification used the GitHub API rather than the runbook's
   `git merge-base --is-ancestor` test. That test is blind to **squash merges**:
   GitHub writes a new commit on `main`, so the branch commits never become
   ancestors of `main` and a fully merged branch is reported as unmerged. Of the
   80 non-`main` heads, `--merged` found 1; the PR API found 61 with
   `merged_at` set.
3. For each candidate, the branch tip was compared with the merged PR's
   `head.sha`. **Zero mismatches** — no branch had commits pushed after its PR
   merged.

## Classification

| Class | Count | Action |
|---|---:|---|
| Merged PR, no open PR | 61 | deleted |
| Open PR (10 drafts + `dependabot/setup-node-7`) | 11 | kept |
| No PR at all, unmerged, under 30 days old | 8 | kept |

Dependabot branches were treated as residue once their PR was merged — the bot's
lifecycle for those refs is over and it cannot complete a superseded bump. The
one dependabot branch with an **open** PR was kept.

## Deleted heads (61)

Recovery handle: `git push origin <sha>:refs/heads/<branch>`.

| Tip SHA | Branch |
|---|---|
| `d0b4fbe4116c` | `architecture/server-side-admin-foundation` |
| `806f076b860c` | `audit/fix-blueprint-traceability` |
| `ccf92d03dd27` | `backend/align-opaque-secret-reference-schemes` |
| `1e49fb88c2be` | `backend/audit-admin-http-requests` |
| `66126e29e8aa` | `backend/change-request-idempotency` |
| `35b77ff4f762` | `backend/configuration-demo-read-apis-v3` |
| `9cf7e362dd72` | `backend/cors-preflight-support` |
| `429393967b20` | `backend/governed-change-request-http-api` |
| `2d7ddb96ea4a` | `backend/governed-change-request-submission` |
| `9ccb47491aeb` | `backend/oidc-mfa-bearer-authenticator` |
| `3ddf47ca0b43` | `backend/postgres-audit-writer` |
| `6033e71be38b` | `backend/postgres-rbac-authorizer` |
| `1eeb873f168c` | `backend/postgres-registry-adapter` |
| `88eadbe39f34` | `backend/server-http-foundation` |
| `5e6842026b30` | `backend/wire-postgres-adapters-runtime` |
| `d6b592b74303` | `chore/codeql-action-v4-refresh` |
| `665fac11c56f` | `chore/fix-dependabot-label-config` |
| `c5604246f2ad` | `ci/postgres-registry-integration` |
| `431f87aceab8` | `database/seed-admin-permission-catalog` |
| `af9122c95ea9` | `dependabot/github_actions/actions/checkout-7` |
| `ee5d5cae56e3` | `dependabot/github_actions/actions/setup-node-6` |
| `21b1093b9565` | `docs/correct-oq01-oq02-module-mapping` |
| `2fd7ec572126` | `docs/document-migration-runner-and-ci` |
| `caaf4f77f8fc` | `docs/record-approval-queue-read-api-evidence` |
| `3755357ae7a8` | `docs/record-control-plane-hardening` |
| `48f7e97b8c49` | `docs/record-immutable-migration-ledger-evidence` |
| `cb889d4f4c9c` | `docs/record-mac-demo-read-api-evidence` |
| `2e8da4c40c56` | `docs/record-migration-checksum-evidence` |
| `fc3355484a74` | `docs/record-npm-audit-ci-gate` |
| `42cea07e5c93` | `docs/record-oidc-authentication-evidence` |
| `e9eda1f43d12` | `docs/record-oidc-pkce-frontend-evidence` |
| `218706f680d8` | `docs/record-permission-catalog-ci-evidence` |
| `7b0e2c7e3c13` | `docs/record-postgres-adapter-integration-evidence` |
| `e04c757a49be` | `docs/record-runtime-wiring-evidence` |
| `a9df4205c05f` | `docs/record-secret-reference-alignment-evidence` |
| `b6dd342b675c` | `docs/record-server-and-postgres-adapter-evidence` |
| `3b479dec6707` | `docs/refresh-implementation-status` |
| `b4b28fbfe48e` | `docs/refresh-implementation-status-after-pr16` |
| `839f5f8916ef` | `docs/refresh-validation-baseline` |
| `126cb6000214` | `docs/update-migration-concurrency-evidence` |
| `31fba69aba3b` | `feat/oq01-oidc-callback-boundary` |
| `48372a93b8fa` | `feat/oq01-oidc-code-exchange-verification` |
| `830985f8fda2` | `feat/oq01-oidc-http-login-session-routes` |
| `83af85b9cbac` | `feat/oq01-persistent-oidc-transactions` |
| `b25d8266ca65` | `feat/oq01-runtime-oidc-composition` |
| `57e4aa828474` | `feat/oq01-session-runtime-wiring` |
| `c313e0833189` | `feat/oq01-workspace-context-http-integration` |
| `ec223bb9d170` | `feat/ordered-database-migration-runner` |
| `359f0f2f4d4d` | `feat/postgres-control-plane-foundation` |
| `28e7822a2f3a` | `fix/approval-state-transition-gate` |
| `9df77f634eb9` | `fix/concurrent-migration-runner-lock` |
| `b97b41daa9de` | `fix/oq01-oidc-callback-path-hardening` |
| `ff5c5e18d2f2` | `frontend/oidc-pkce-authentication` |
| `d1c0606ba740` | `hardening/admin-api-client-tests` |
| `f108e7aee18f` | `security/audit-dependency-tree-in-ci` |
| `ab26c0c858e7` | `security/block-audit-history-truncate` |
| `84a7633d2829` | `security/change-request-state-machine` |
| `80988ef09061` | `security/immutable-migration-ledger` |
| `b509354e9a0c` | `security/migration-checksum-drift-detection` |
| `9f11bbcf1af7` | `test/control-plane-approval-integrity` |
| `4e17294f443e` | `test/oq01-session-cookie-bearer-precedence` |

## Kept heads (19)

| Branch | Reason |
|---|---|
| `dependabot/github_actions/actions/setup-node-7` | open pull request |
| `feat/oq18-persistent-risk-policy-foundation` | open pull request |
| `feat/oq01-session-bound-workspace-selection` | open pull request |
| `fix/oq01-preserve-membership-context` | open pull request |
| `feat/oq01-tenant-workspace-membership` | open pull request |
| `fix/oq01-branded-domain-boundary` | open pull request |
| `feat/oq-01-24-workstream-kickoff` | open pull request |
| `feat/admin-session-bootstrap-boundary` | open pull request |
| `research/post-quantum-cryptography-programme` | open pull request |
| `fix/explicit-change-request-mutation-gate` | open pull request |
| `docs/change-request-http-api-contract` | open pull request |
| `backend/change-request-service` | no pull request, unmerged work under 30 days old |
| `backend/configuration-demo-read-apis` | no pull request, unmerged work under 30 days old |
| `backend/configuration-demo-read-apis-v2` | no pull request, unmerged work under 30 days old |
| `docs/record-change-request-idempotency-evidence` | no pull request, unmerged work under 30 days old |
| `docs/record-change-request-service-evidence` | no pull request, unmerged work under 30 days old |
| `docs/record-cors-preflight-evidence` | no pull request, unmerged work under 30 days old |
| `docs/record-oidc-mfa-verification-evidence` | no pull request, unmerged work under 30 days old |
| `feat/oq01-append-only-domain-events` | no pull request, unmerged work under 30 days old |

## Watch-outs

Three defects in `BRANCH_PRUNE_RUNBOOK.md` give wrong answers when followed
literally. All three surfaced during this execution; all three are now fixed in
the runbook.

### 1. `git remote prune origin` is a no-op on a single-branch clone

A `--single-branch` clone (or a fetch that was ever narrowed to one ref) writes
`+refs/heads/main:refs/remotes/origin/main` into `remote.origin.fetch`. In that
state `git remote prune origin` can only prune refs under
`refs/remotes/origin/main`, so it prunes nothing. Immediately after deleting 61
branches the local tracking refs still listed 81 heads while `git ls-remote`
showed 20.

Fix, once, in the working clone:

```bash
git config --replace-all remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'
git fetch --prune origin
git for-each-ref --format='%(refname:short)' refs/remotes/origin | wc -l
```

Without this the inventory in §3 is stale and re-running the classification
reports branches that no longer exist on the remote.

### 2. `git merge-base --is-ancestor` cannot see a squash merge

Every pull request in this repository is merged with **squash**. GitHub rewrites
the branch's commits into a single new commit on `main`, so the branch tip never
becomes an ancestor of `main` even when all of its content is there. The
runbook's "authoritative" test therefore reported almost every merged branch as
`UNMERGED`:

```
$ git branch -r --merged origin/main | grep -v origin/main | wc -l
1
$ # same 80 heads, same moment, GitHub API filtered on merged_at != null: 61
```

Acting on the local test alone would have kept 60 dead branches alive forever
and archived 60 pieces of already-merged work. The authoritative signal is the
pull-request record — `merged_at` is non-null **and** `head.sha` equals the
branch tip — with the git ancestry test used only as a cross-check, never as the
sole basis for `DELETE`.

### 3. The `DELETE` re-check command was inverted

§4 told the executor to run `git log --oneline origin/main --not "$candidate"`
and expect empty output. That asks which commits `main` has that the *branch*
lacks, so on any stale branch it prints every commit merged since the branch was
cut — never empty, and never evidence about the branch. The direction that
answers the question is `git log --oneline "$candidate" --not origin/main`, and
under squash merges even that over-reports, because the branch's original
commits stay distinct from the squashed commit on `main`.

The check that actually settles it is a tree comparison:
`git diff --quiet origin/main "$candidate"`. Identical trees mean the branch is
inert. Differing trees with superseded content mean the work landed anyway; the
PR number is the evidence. Differing trees with content `main` never received
mean the branch belongs in `ARCHIVE-THEN-DELETE`.

## Left untouched, deliberately

These were enumerated during the same pass and judged not to be defects, so
nothing was changed for them:

- **The 11 open pull requests.** Ten are owner drafts (2 days old) for the
  OQ-01/OQ-18 workstreams; the eleventh is Dependabot #80. Drafts are in-flight
  work, not a backlog.
- **Dependabot #80** (`actions/setup-node` 6 → 7) is superseded: `f67de13`
  already moved both workflows to `@v7`. The bot closes it on its next run.
  Closing it by hand needs a token that this execution does not hold.
- **Issue #57** (transactional change-request service wired to authenticated MAC
  workflows) is a multi-part feature request whose surrounding work is already
  in draft PRs #60/#61. It is tracked backlog, not a bug.
- **`npm run dev` refusing to start.** A Vite server for this project was
  already listening on `http://localhost:5173/` (PID 2656, `HTTP 200`). The
  refusal is Vite's duplicate-instance guard working correctly; no process was
  killed.
