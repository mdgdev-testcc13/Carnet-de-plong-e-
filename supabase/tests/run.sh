#!/usr/bin/env bash
# Teste les migrations sur un PostgreSQL local jetable (16+), avec des bouchons de Supabase.
# Usage : PG_BIN=/usr/lib/postgresql/16/bin ./supabase/tests/run.sh
# Les lignes « ERROR » attendues sont les refus voulus (RLS, privilèges, contraintes).
set -euo pipefail
PG_BIN="${PG_BIN:-$(dirname "$(command -v initdb || echo /usr/lib/postgresql/16/bin/initdb)")}"
HERE="$(cd "$(dirname "$0")" && pwd)"
DIR="$(mktemp -d)"
trap '"$PG_BIN/pg_ctl" -D "$DIR/data" stop -m fast >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"$PG_BIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
"$PG_BIN/pg_ctl" -D "$DIR/data" -o "-k $DIR -p 54329 -c listen_addresses=" -l "$DIR/log" start >/dev/null
P=(psql -h "$DIR" -p 54329 -U postgres -v ON_ERROR_STOP=1 -q)
"${P[@]}" -c 'create database carnet'
"${P[@]}" -d carnet -f "$HERE/00_supabase_stubs.sql" 2>/dev/null
for run in 1 2; do
  for f in "$HERE"/../migrations/*.sql; do
    "${P[@]}" -d carnet -f "$f" >/dev/null   # échec = arrêt du script (set -e)
    echo "migration $(basename "$f") (passage $run) : OK"
  done
done
echo "--- 10_rls_core.sql";  psql -h "$DIR" -p 54329 -U postgres -d carnet -f "$HERE/10_rls_core.sql" 2>&1 | grep -E 'ERROR|bob sees' || true
"${P[@]}" -c 'create database carnet2'; "${P[@]}" -d carnet2 -f "$HERE/00_supabase_stubs.sql" 2>/dev/null
for f in "$HERE"/../migrations/*.sql; do "${P[@]}" -d carnet2 -f "$f" >/dev/null; done
echo "--- 20_features.sql"; psql -h "$DIR" -p 54329 -U postgres -d carnet2 -f "$HERE/20_features.sql" 2>&1 | grep -v -E '^(SET|RESET|INSERT|UPDATE)' || true
"${P[@]}" -c 'create database carnet3'; "${P[@]}" -d carnet3 -f "$HERE/00_supabase_stubs.sql" 2>/dev/null
for f in "$HERE"/../migrations/*.sql; do "${P[@]}" -d carnet3 -f "$f" >/dev/null; done
echo "--- 30_logbook_plus.sql"; psql -h "$DIR" -p 54329 -U postgres -d carnet3 -f "$HERE/30_logbook_plus.sql" 2>&1 | grep -v -E '^(SET|RESET|INSERT|UPDATE|DELETE)' || true
"${P[@]}" -c 'create database carnet4'; "${P[@]}" -d carnet4 -f "$HERE/00_supabase_stubs.sql" 2>/dev/null
for f in "$HERE"/../migrations/*.sql; do "${P[@]}" -d carnet4 -f "$f" >/dev/null; done
echo "--- 40_admin_stats.sql"; psql -h "$DIR" -p 54329 -U postgres -d carnet4 -f "$HERE/40_admin_stats.sql" 2>&1 | grep -v -E '^(SET|RESET|INSERT|UPDATE|DELETE)' || true
