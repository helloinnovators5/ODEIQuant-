# Branch prune runbook

**Status:** procedure only — nothing in this repository runbook deletes anything
automatically. Every destructive step below requires a recorded human approval.

**Baseline measured 2026-12-07** on `helloinnovators5/ODEIQuant-`: **81 remote heads**,
of which 80 are not `main`.

| Prefix | Count |
|---|---:|
| `docs/` | 24 |
| `backend/` | 16 |
| `feat/` | 15 |
| `fix/` | 6 |
| `security/` | 5 |
| `dependabot/` | 3 |
| `test/` | 2 |
| `chore/` | 2 |
| `research/`, `audit/`, `architecture/`, `ci/`, `database/`, `hardening/`, `frontend/`, unprefixed | 1 each |

## 1. Why this matters

An 80-branch backlog is not cosmetic. It causes four concrete problems:

- **Review ambiguity.** With dozens of near-duplicate names
  (`backend/configuration-demo-read-apis` and `backend/configuration-demo-read-apis-v2`,
  or several `docs/` branches touching the same register), a reviewer cannot tell which
  branch is authoritative. Work gets re-done or reverted by accident.
- **False history.** `IMPLEMENTATION_STATUS.md` cites merge commits by SHA. A stale branch
  tip pointing at pre-merge work makes it look like unreviewed code is pending.
- **Secret-leak surface.** Old branches keep old `.env` values, tokens pasted into a
  commit, and removed-but-fetchable fixtures alive indefinitely.
- **Dependabot noise.** `dependabot/` branches cannot be pruned by hand without
  interrupting the bot's own lifecycle.

## 2. Hard preconditions

Do not start until all four are true:

1. **Dual control is arranged.** One person produces the deletion list; a second,
   different person approves it in writing. The two people must not be the same account.
   This mirrors the four-eyes rule the control plane enforces in
   `database/migrations/001_control_plane_foundation.sql`; deleting a branch destroys
   evidence, so it gets the same treatment.
2. **A full local clone exists** (not `--depth 1`). Shallow clones cannot answer
   "is this merged?" and every classification below will be wrong.
3. **Repository admin rights** are held by the executor — branch deletion needs the
   `delete` permission on `refs/heads/*`.
4. **No in-flight pull request** is open from any branch you intend to delete. Check
   **Pull requests → Closed** as well: a closed-but-unmerged PR is *not* automatically
   safe to delete (see §4).

## 3. Phase 1 — inventory (read-only)

Run in the full clone. Nothing here mutates anything.

```bash
git fetch --prune origin
git branch -r --no-merged origin/main       # candidates that are NOT merged
git branch -r --merged   origin/main        # already contained in main
```

Enumerate with machine-readable output, including the tip SHA (record this — it is the
only recovery handle):

```bash
git for-each-ref --format='%(objectname) %(refname:short) %(committerdate:short)' \
  refs/remotes/origin \
  | grep -v '^[0-9a-f]* origin/HEAD ' \
  | grep -v ' origin/main ' \
  | sort -k3 > branch-inventory.txt
wc -l branch-inventory.txt
```

Also record the open-PR set:

```bash
gh pr list --state open --json headRefName --jq '.[].headRefName' | sort > open-pr-branches.txt
```

## 4. Phase 2 — classify

Apply these rules in order. **The first matching rule wins.**

| Class | Rule | Action |
|---|---|---|
| **KEEP-PROTECTED** | Branch is `main`, or matches a protected pattern the owners have declared. | Never delete. |
| **KEEP-OPEN-PR** | Branch name appears in `open-pr-branches.txt`. | Never delete. Close or merge the PR first. |
| **KEEP-BOT** | Branch starts with `dependabot/`. | Never delete by hand; let Dependabot close or rebase it. |
| **KEEP-UNMERGED-RECENT** | Not an ancestor of `origin/main` **and** last commit is under 30 days old. | Keep. Someone may still be working, or a PR is about to open. |
| **ARCHIVE-THEN-DELETE** | Not an ancestor of `origin/main`, last commit over 30 days old, and no explanatory note. | Tag as `archive/<branch>` first, then delete. |
| **DELETE** | Ancestor of `origin/main` (fully merged) and no open PR and not a bot branch. | Delete after approval. |

Merged test, per branch — this is the authoritative check, not the branch name:

```bash
for b in $(cut -d' ' -f2 branch-inventory.txt); do
  if git merge-base --is-ancestor "$b" origin/main; then
    echo "MERGED   $b"
  else
    echo "UNMERGED $b"
  fi
done | sort | tee branch-classification.txt
```

**Why `ARCHIVE-THEN-DELETE` exists.** A deleted branch's commits stay reachable only while
something else points at them. Once the ref is gone, the work is recoverable solely through
the GitHub web UI for a short window, if at all. A tag preserves it permanently and costs
nothing. Do not skip this step for unmerged work just because the branch looks abandoned.

Diff each `DELETE` candidate against `main` to confirm it contributes nothing:

```bash
git log --oneline origin/main --not "$candidate" | head -1   # must be empty output
```

If that prints a commit, the branch adds something `main` lacks — it belongs in
`ARCHIVE-THEN-DELETE`, not `DELETE`.

## 5. Phase 3 — approval record

The approval is a written artefact, not a chat message. Commit it (or attach it to the
tracking issue) with these fields:

```
Branch prune approval
Date:            <YYYY-MM-DD>
Inventory:       branch-inventory.txt  (sha256: <hash>)
Classification:  branch-classification.txt  (sha256: <hash>)
Requested by:    <name>   (produced the list)
Approved by:     <different name>   (reviewed the list)
Scope:           <n> DELETE, <n> ARCHIVE-THEN-DELETE, <n> KEEP
Exclusions:      main; dependabot/*; all open-PR branches
Justification:   <one line per plan, or reference to the tracking issue>
```

Hashes matter: they bind the approval to the exact list. If the list changes after
approval, the approval is void and must be re-issued.

## 6. Phase 4 — dry run

Print exactly what will be executed, and read it end to end before running anything:

```bash
grep '^DELETE ' branch-classification.txt | cut -d' ' -f2 | tee to-delete.txt
wc -l to-delete.txt
# Sanity: nothing protected may appear.
grep -E '(^|/)(main|master)$|^origin/dependabot/' to-delete.txt && echo 'ABORT: protected ref in list' && exit 1
comm -12 <(sort to-delete.txt) <(sort open-pr-branches.txt) && echo 'ABORT: open PR branch in list' && exit 1
```

## 7. Phase 5 — execute

**Archive first, for every `ARCHIVE-THEN-DELETE` branch:**

```bash
while read -r branch; do
  tag="archive/${branch#origin/}"
  git tag -a "$tag" -m "Archived from $branch before prune, approved <date>" "$branch"
  git push origin "$tag"
done < to-archive.txt
```

Verify the tags exist on the remote before continuing. If push of any tag fails, **stop** —
do not delete a branch whose archive did not land.

**Then delete, one branch at a time, with the mapping verified:**

```bash
while read -r branch; do
  name="${branch#origin/}"
  echo "deleting $name"
  git push origin --delete "$name" || { echo "FAILED: $name"; break; }
done < to-delete.txt
```

Delete in small batches (10–20) and re-run the inventory between batches. A bulk
`--delete` loop that runs to completion after one failure hides the failure.

## 8. Phase 6 — verify and record

```bash
git fetch --prune origin
git ls-remote --heads origin | wc -l        # expect 81 minus the deleted count
```

Then update the record:

- Append to the tracking issue: date, approved-by, counts deleted, counts archived,
  and the tag names created.
- If any deletion proves wrong, restore immediately from the tag:
  ```bash
  git push origin "archive/<name>:refs/heads/<name>"
  ```
  A merged branch can be recreated from `main` if it contained nothing unique, but restore
  from the archive tag instead so history is exact rather than reconstructed.

## 9. Recurring hygiene (prevents the backlog returning)

- Enable **Settings → General → Automatically delete head branches** so merged PRs do
  not leave a branch behind.
- Keep Dependabot configured with `open-pull-requests-limit` in
  `.github/dependabot.yml`; an unbounded limit is how `dependabot/` branches accumulate.
- Prune quarterly using this runbook rather than in one annual sweep — a 15-branch review
  is tractable; an 80-branch review is where mistakes happen.

## 10. Explicit non-goals

This runbook does not authorise deleting tags, force-pushing, rewriting history, deleting
`main`, or removing a branch that has an open or recently closed pull request. Those are
separate changes with their own approval.
