# OQ-09 nightly research review and improvement approval

## Proposal selection

The nightly-review engine accepts up to 100 candidate experiments and emits at most three suggestions. A candidate must have a SHA-256 fingerprint, versioned strategy identity, a human-readable change summary, reproducible before/after backtests on the same out-of-sample window, and explicit fees, spread, slippage, funding and leakage-audit evidence.

An improvement is eligible only when net return and Sharpe improve, max drawdown does not worsen, and the resulting drawdown remains at or below 15%. Candidates are ranked by Sharpe improvement, then net-return improvement. Incomplete or non-improving candidates are rejected with a reason.

## Human command boundary

- `skip` records a deliberate skip and never changes source.
- `apply 1`, `apply 2` or `apply 3` requires an identified human actor, MFA, two distinct approval references and a selected proposal from the exact review batch.
- An approved action is only `approved_for_pull_request`. It does not edit source, merge a pull request, deploy code or authorize trading.

## Not yet connected

This is a deterministic selector and approval-contract foundation. No 02:00 scheduler, persistent experiment database, AI-generated fix worker, before/after backtest execution service, Telegram/ChatGPT command listener, pull-request automation or production approval ledger is connected. Production must persist the batch and approvals with immutable fingerprints and audit events before acting on them.