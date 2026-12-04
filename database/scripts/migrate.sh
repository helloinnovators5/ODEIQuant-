#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the target PostgreSQL database}"
command -v psql >/dev/null 2>&1 || {
  printf '%s\n' "ERROR: psql is required to run database migrations." >&2
  exit 127
}
command -v sha256sum >/dev/null 2>&1 || {
  printf '%s\n' "ERROR: sha256sum is required to verify migration integrity." >&2
  exit 127
}

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
migration_dir="$(cd -- "${script_dir}/../migrations" && pwd)"
mapfile -t migrations < <(find "$migration_dir" -maxdepth 1 -type f -name '[0-9][0-9][0-9]_*.sql' -print | LC_ALL=C sort)

if (("${#migrations[@]}" == 0)); then
  printf '%s\n' "ERROR: no numbered SQL migrations found in $migration_dir" >&2
  exit 1
fi

# A single psql session retains this advisory lock across each migration's
# BEGIN/COMMIT, preventing two deployment runners from applying the same file.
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
    if [[ "$migration" == *"'"* || "$migration" == *$'\n'* ]]; then
      printf 'ERROR: unsupported character in migration path: %s\n' "$migration" >&2
      exit 1
    fi

    printf '%s\n' "SELECT to_regclass('control_plane.schema_migrations') IS NOT NULL AS migration_ledger_exists \gset"
    printf '%s\n' '\if :migration_ledger_exists'
    printf "  SELECT EXISTS (SELECT 1 FROM control_plane.schema_migrations WHERE version = '%s') AS migration_already_applied \gset\n" "$version"
    printf '%s\n' '  \if :migration_already_applied'
    printf '%s\n' "    \echo SKIP already applied: $version"
    printf '%s\n' '  \else'
    printf '%s\n' "    \echo APPLY: $version"
    printf "    \ir '%s'\n" "$migration"
    printf '%s\n' '  \endif'
    printf '%s\n' '\else'
    if (( index == 0 )) && [[ "$version" == "001_control_plane_foundation" ]]; then
      printf '%s\n' "  \echo APPLY initial migration: $version"
      printf "  \ir '%s'\n" "$migration"
    else
      printf '%s\n' "  \echo ERROR: migration ledger missing before $version"
      printf '%s\n' '  \quit 3'
    fi
    printf '%s\n' '\endif'
    printf "DO \$verify\$ BEGIN IF NOT EXISTS (SELECT 1 FROM control_plane.schema_migrations WHERE version = '%s') THEN RAISE EXCEPTION 'migration version not recorded: %s'; END IF; END \$verify\$;\n" "$version" "$version"
  done

  # Migration 003 introduces the checksum column. Once present, backfill
  # previously applied rows exactly once and reject any later file drift.
  printf '%s\n' "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'control_plane' AND table_name = 'schema_migrations' AND column_name = 'checksum_sha256') AS checksum_column_exists \\gset"
  printf '%s\n' '\\if :checksum_column_exists'
  for migration in "${migrations[@]}"; do
    filename="$(basename -- "$migration")"
    version="${filename%.sql}"
    checksum="$(sha256sum "$migration" | awk '{print $1}')"
    printf "  DO \\$checksum\\$ DECLARE stored_checksum text; BEGIN SELECT checksum_sha256 INTO stored_checksum FROM control_plane.schema_migrations WHERE version = '%s'; IF stored_checksum IS NULL THEN UPDATE control_plane.schema_migrations SET checksum_sha256 = '%s' WHERE version = '%s' AND checksum_sha256 IS NULL; ELSIF stored_checksum <> '%s' THEN RAISE EXCEPTION 'migration checksum mismatch for %%', '%s'; END IF; END \\$checksum\\$;\\n" "$version" "$checksum" "$version" "$checksum" "$version"
  done
  printf '%s\\n' '\\endif'
  printf '%s\\n' "SELECT pg_advisory_unlock(724019260381);"
  printf '%s\n' '\echo Migration scan complete.'
} > "$psql_script"

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$psql_script"
