# OQ-20 → OQ-19 supervised settlement ledger reconciliation worker

This separately supervised process retries posting already-settled, provider-confirmed and independently approved settlement records into the append-only ledger. It does **not** initiate payments, instruct a broker/bank, mark a settlement as paid, or infer accounting direction. It only posts records that pass the existing settlement evidence and ledger invariants.

## Run

```sh
npm run worker:settlement-ledger-reconciliation
```

Required server-only configuration:

- `MONGODB_URI`: connection URI for the MongoDB replica-set deployment.
- `MONGODB_DATABASE`: database name.
- `SETTLEMENT_LEDGER_TENANT_ID`: one explicit tenant UUID.
- `SETTLEMENT_LEDGER_WORKSPACE_ID`: one explicit workspace UUID.
- `SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON`: operator-approved JSON object mapping every enabled currency to distinct debit and credit account identifiers, for example:

```json
{
  "USD": {
    "debitAccount": "ASSET.SETTLEMENT_CLEARING.USD",
    "creditAccount": "ASSET.CASH.USD"
  },
  "EUR": {
    "debitAccount": "ASSET.SETTLEMENT_CLEARING.EUR",
    "creditAccount": "ASSET.CASH.EUR"
  }
}
```

Account names must end with the exact currency suffix (`.USD` or `:USD`, for example). The worker refuses to process a currency without an explicit mapping. The mapping is accounting policy and must be approved by the organization's finance/control owner; the sample above is illustrative, not a prescribed chart of accounts.

Optional configuration:

- `SETTLEMENT_LEDGER_WORKER_INTERVAL_MS`: polling interval, default 15000; range 1000–300000.
- `SETTLEMENT_LEDGER_WORKER_BATCH_SIZE`: maximum settlements per poll, default 100; range 1–500.

## Safety and operations

- Each worker instance is scoped to exactly one tenant and workspace. Run separate supervised instances for other scopes; do not broaden the scope by supplying wildcard values.
- The worker uses the existing bounded reconciliation worker and deterministic journal-entry identity. Retrying after a crash is idempotent; settlement marking is retried if the journal write succeeded but the settlement marker did not.
- Only a `settled` record with provider confirmation, independent approval, canonical value timestamp and successful reconciliation can be posted.
- Debit/credit account direction is never inferred. Missing or invalid currency mappings fail closed.
- The process emits aggregate counts only, does not print settlement or account details, retries transient failures on the next poll, drains active work on SIGTERM/SIGINT and closes MongoDB cleanly.
- A MongoDB-backed distributed lease is acquired per tenant/workspace scope before each batch. The lease uses an atomic unique-key claim, periodic renewal and a monotonically increasing fencing token; stale owners cannot renew or release a successor's lease. Lease documents are retained so fencing counters cannot reset.
- Run under a process supervisor with restart policy, resource limits and log/alert collection. Multiple instances may be deployed for the same scope; only the current lease owner runs a batch. If a lease is lost during an in-flight batch, the process stops future polling; deterministic journal identity remains the final duplicate-posting safeguard.

## Acceptance still required

This worker command and its configuration validation are code-level operational foundations, not proof of production operation. Acceptance still requires a dedicated replica-set environment, finance-approved mappings, integration tests covering posting/replay/crash recovery and multiple worker instances, supervised deployment, monitoring/alerting, and reconciliation against provider statements and bank/custody records. No production payout or live-money capability is enabled by this worker.
