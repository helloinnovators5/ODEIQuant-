#!/usr/bin/env bash
# Run the control-plane schema invariant suite against an already-migrated database.
#
# The suite asserts that the migration ledger records exactly the migrations present in
# database/migrations. That count is derived here, from the repository, and passed to psql
# as `-v expected_migrations=<n>`. It is deliberately not hardcoded in the SQL: adding a
# migration would otherwise fail an unrelated assertion and invite someone to bump the
# literal instead of investigating.
set -Eeuo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the migrated PostgreSQL database}"
command -v psql >/dev/null 2>&1 || {
  printf '%s\n' "ERROR: psql is required to run the control-plane schema tests." >&2
  exit 127
}

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
root_dir="$(cd -- "${script_dir}/../.." && pwd)"
migration_dir="${root_dir}/database/migrations"
test_file="${root_dir}/database/tests/001_control_plane_foundation.test.sql"

if [[ ! -f "$test_file" ]]; then
  printf 'ERROR: schema test file not found: %s\n' "$test_file" >&2
  exit 1
fi

# Same selection rule as database/scripts/migrate.sh, so the expected count and the set of
# applied migrations cannot drift apart.
mapfile -t migrations < <(find "$migration_dir" -maxdepth 1 -type f -name '[0-9][0-9][0-9]_*.sql' -print | LC_ALL=C sort)
expected_migrations="${#migrations[@]}"

if ((expected_migrations == 0)); then
  printf 'ERROR: no numbered SQL migrations found in %s\n' "$migration_dir" >&2
  exit 1
fi

printf 'Expecting the ledger to record %d migration(s).\n' "$expected_migrations"

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -v expected_migrations="$expected_migrations" -f "$test_file"

# The suite runs inside BEGIN/ROLLBACK, so it cannot observe committed state after it
# exits. Re-read the ledger in a separate session as a final, independent confirmation.
recorded="$(psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -tAc 'SELECT count(*) FROM control_plane.schema_migrations;')"
recorded="${recorded//[[:space:]]/}"
if [[ "$recorded" != "$expected_migrations" ]]; then
  printf 'ERROR: ledger records %s migration(s) but the repository contains %d.\n' \
    "$recorded" "$expected_migrations" >&2
  exit 1
fi

printf 'Schema invariants passed; ledger and repository agree on %s migration(s).\n' "$recorded"
