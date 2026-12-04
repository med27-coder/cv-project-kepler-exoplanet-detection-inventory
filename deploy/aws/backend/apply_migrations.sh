#!/usr/bin/env bash
# Applies supabase/migrations/ (copied to ./migrations) to the demo database, in order, each exactly once.
# Usage: bash apply_migrations.sh <the docker compose command for this stack, e.g. sudo docker compose -f compose.yml>
# Waits until Auth has created its schema (our migrations build on auth.users), records each applied file in
# supabase_migrations.schema_migrations (the table the Supabase CLI uses), and stops at the first error.
set -euo pipefail
if [ "$#" -eq 0 ]; then echo "usage: bash apply_migrations.sh <docker compose command>" >&2; exit 2; fi
psql() { "$@" exec -T db psql -v ON_ERROR_STOP=1 -q -U postgres -h localhost -d postgres; }
dc=("$@")

for i in $(seq 1 60); do
  ready=$(echo "select to_regclass('auth.users') is not null and to_regclass('auth.identities') is not null;" \
          | "${dc[@]}" exec -T db psql -tA -U postgres -h localhost -d postgres 2>/dev/null || true)
  [ "$ready" = "t" ] && break
  sleep 2
done
[ "${ready:-}" = "t" ] || { echo "Auth never created its schema" >&2; exit 1; }

echo "create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);" \
  | psql "${dc[@]}"

applied=0
for f in migrations/*.sql; do
  base=$(basename "$f" .sql); version=${base%%_*}; name=${base#*_}
  done_already=$(echo "select 1 from supabase_migrations.schema_migrations where version = '$version';" \
                 | "${dc[@]}" exec -T db psql -tA -U postgres -h localhost -d postgres)
  [ "$done_already" = "1" ] && continue
  { echo "begin;"; cat "$f"; echo ";";
    echo "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '$name');";
    echo "commit;"; } | psql "${dc[@]}"
  echo "applied $base"; applied=$((applied + 1))
done
echo "migrations: $applied new"
