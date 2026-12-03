#!/usr/bin/env bash
# Validates supabase/migrations against a throwaway local Postgres (16+) with
# minimal Supabase stand-ins (auth.uid(), roles, storage), then runs the RLS and
# capture-function checks in supabase/tests. Usage: PGHOST=… PGPORT=… scripts/test-sql.sh
set -euo pipefail
DB="aihub_sqltest_$$"
psql -v ON_ERROR_STOP=1 -q -c "create database $DB"
trap 'psql -q -c "drop database if exists $DB" >/dev/null' EXIT
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/tests/00_supabase_stubs.sql 2>/dev/null
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f"; done
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/tests/10_rls_and_capture.sql 2>&1 | grep -E "ok:|ERROR" 
echo "SQL checks passed"
