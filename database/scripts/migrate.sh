#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the target PostgreSQL database}"
command -v psql >/dev/null 2>&1 || {
  printf '%s\\n' "ERROR: psql is required to run database migrations." >&2
  exit 127
}

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
migration_dir="$(cd -- "${script_dir}/../migrations" && pwd)"
mapfile -t migrations < <(find "$migration_dir" -maxdepth 1 -type f -name '[0-9][0-9][0-9]_*.sql' -print | LC_ALL=C sort)

if (("${#migrations[@]}" == 0)); then
  printf '%s\\n' "ERROR: no numbered SQL migrations found in $migration_dir" >&2
  exit 1
fi

psql_base=(psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1)

for migration in "${migrations[@]}"; do
  filename="$(basename -- "$migration")"
  version="${filename%.sql}"

  if [[ ! "$version" =~ ^[0-9]{3}_[a-z0-9_]+$ ]]; then
    printf 'ERROR: invalid migration filename: %s\\n' "$filename" >&2
    exit 1
  fi

  has_ledger="$("${psql_base[@]}" -Atqc "SELECT to_regclass('control_plane.schema_migrations') IS NOT NULL")"

  if [[ "$has_ledger" == "t" ]]; then
    applied="$("${psql_base[@]}" -v migration_version="$version" -Atqc \
      "SELECT EXISTS (SELECT 1 FROM control_plane.schema_migrations WHERE version = :'migration_version')")"
    if [[ "$applied" == "t" ]]; then
      printf 'SKIP already applied: %s\\n' "$version"
      continue
    fi
  elif [[ "$version" != "001_control_plane_foundation" ]]; then
    printf 'ERROR: migration ledger is missing before %s; refusing to guess database state.\\n' "$version" >&2
    exit 1
  fi

  printf 'APPLY: %s\\n' "$version"
  "${psql_base[@]}" -f "$migration"

  has_ledger="$("${psql_base[@]}" -Atqc "SELECT to_regclass('control_plane.schema_migrations') IS NOT NULL")"
  if [[ "$has_ledger" != "t" ]]; then
    printf 'ERROR: migration %s did not create the migration ledger.\\n' "$version" >&2
    exit 1
  fi

  applied="$("${psql_base[@]}" -v migration_version="$version" -Atqc \
    "SELECT EXISTS (SELECT 1 FROM control_plane.schema_migrations WHERE version = :'migration_version')")"
  if [[ "$applied" != "t" ]]; then
    printf 'ERROR: migration %s completed without recording its version.\\n' "$version" >&2
    exit 1
  fi
done

printf '%s\\n' "Migration scan complete."
