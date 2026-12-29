# MAC synthetic demo-data fixture provider contract

## Why this exists

The dataset registry stores metadata, not domain fixture rows. A state change such as enable, disable, show or hide changes registry visibility only. It must not be presented as proof that synthetic records were created, reset or deleted.

The fixture provider contract makes destructive and data-mutating operations explicit. Each dataset has a `provider_key`; migration 028 adds the column and extends the operation action constraint with `seed` and `reset`. Existing datasets receive the `unconfigured` provider key until a trusted provider is registered.

## Registering providers

Server composition passes trusted provider implementations through `createServerRuntime({ demoDataFixtureProviders })`. The registry validates provider keys and plain own-data method records. Supported methods are:

- `seed(client, context)`
- `reset(client, context)`
- `remove(client, context)`

Only the methods supplied by a provider are advertised to the UI as supported actions. The provider key is a stable identifier, not executable code or a user-controlled module path.

Each method receives the same PostgreSQL transaction client used for the dataset operation, plus a frozen context containing dataset ID, scope ID, provider key, actor ID, action and change reason. Provider implementations must restrict writes to their own synthetic rows, preserve tenant/scope isolation, use deterministic fixture identities and perform no external side effects. They must use the supplied transaction client; they must not open another database connection.

## Atomicity and failure behavior

The provider runs before the registry state and operation/audit rows are committed. If it throws, the transaction rolls back and the request returns a safe `FIXTURE_OPERATION_FAILED` response. The operation is not marked succeeded and the dataset is not marked removed.

The `remove` action requires the exact confirmation phrase and a registered provider with a `remove` method. Without one, the operation fails with `FIXTURE_PROVIDER_UNAVAILABLE`; the metadata row is not hidden or soft-removed. The frontend disables removal when the provider does not advertise cleanup support.

The `seed` and `reset` controls appear only for datasets whose provider implements those methods. The UI never claims fixture records were changed when no provider is configured.

## Current acceptance boundary

This PR supplies the schema, provider registry contract, transaction orchestration and capability-aware controls. No production fixture provider is registered by default. Existing datasets remain `unconfigured`, so seed/reset and actual record cleanup remain unavailable until a domain-specific provider is implemented and registered. Provider implementations still need dataset-specific integration tests and an operational rollback/retention policy.
