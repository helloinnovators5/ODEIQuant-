#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the target PostgreSQL database}"
command -v psql >/dev/null 2>&1 || {
  printf '%s\n' "ERROR: psql is required to run database migrations." >&2
  exit 127
}

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
migration_dir="$(cd -- "${script_dir}/../migrations" && pwd)"
mapfile -t migrations < <(find "$migration_dir" -maxdepth 1 -type f -name '[0-9][0-9][0-9]_*.sql' -print | LC_ALL=C sort)

if (("${#migrations[@]}" == 0)); then
  printf '%s\n' "ERROR: no numbered SQL migrations found in $migration_dir" >&2
  exit 1
fi

# Generate one psql script so the session-level advisory lock is retained
# across every migration transaction and concurrent runners serialize.
psql_script="$(mktemp)"
trap 'rm -f "$psql_script"' EXIT
{
  printf '%s\n' "SELECT pg_advisory_lock(724019260381);"
  for index in "${!migrations[@]}"; do
    migration="${migrations[$index]}"
    filename="$(basename -- "$migration")"
    version="${filename%.sql}"

    if [[ ! "$version" =~ ^[0-9]{3}_[a-z0-9_]+$ ]]; then
      printf 'ERROR: invalid migration filename: %s\n' "$filename" >&2
      exit 1
    fi

    # Migration paths are repository-controlled; reject characters that
    # could alter psql's quoted \\ir argument.
    if [[ "$migration" == *"'"* || "$migration" == *$'\n'* ]]; then
      printf 'ERROR: unsupported character in migration path: %s\n' "$migration" >&2
      exit 1
    fi

    printf '%s\n' "SELECT to_regclass('control_plane.schema_migrations') IS NOT NULL AS migration_ledger_exists \\gset"
    printf '%s\n' '\\if :migration_ledger_exists'
    printf "  SELECT EXISTS (SELECT 1 FROM control_plane.schema_migrations WHERE version = '%s') AS migration_already_applied \\gset\n" "$version"
    printf '%s\n' '  \\if :migration_already_applied'
    printf '    \\echo SKIP already applied: %s\n' "$version"
    printf '%s\n' '  \\else'
    printf '    \\echo APPLY: %s\n' "$version"
    printf "    \\ir '%s'\n" "$migration"
    printf '%s\n' '  \\endif'
    printf '%s\n' '\\else'
    if (( index == 0 )) && [[ "$version" == "001_control_plane_foundation" ]]; then
      printf '  \\echo APPLY initial migration: %s\n' "$version"
      printf "  \\ir '%s'\n" "$migration"
    else
      printf '  \\echo ERROR: migration ledger missing before %s\n' "$version"
      printf '%s\n' '  \\quit 3'
    fi
    printf '%s\n' '\\endif'
    printf "SELECT CASE WHEN EXISTS (SELECT 1 FROM control_plane.schema_migrations WHERE version = '%s') THEN 1 ELSE 1/0 END;\n" "$version"
  done
  printf '%s\n' "SELECT pg_advisory_unlock(724019260381);"
  printf '%s\n' "\\echo Migration scan complete."
} > "$psql_script"

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$psql_script"
