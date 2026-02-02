#!/bin/bash
set -euo pipefail

# ---------------- CONFIG ----------------
BACKUP_DIR="${1:-}"

CONTAINER="${2:-supabase_container_name}"
DB="${3:-db_name}"
DB_USER="${4:-db_user}"
CONTAINER_STAGING_DIR="/tmp/restore_staging"

if [[ ! -d "$BACKUP_DIR" ]]; then
  echo "Usage: ./organization-restore.sh <backup_dir> [container] [db] [db_user]"
  exit 1
fi

ORG_ID=$(sed -n '2p' "$BACKUP_DIR/organizations.csv" | cut -d',' -f1)

echo "♻️ Merging data from: $BACKUP_DIR"
echo "🏷️ Organization ID: $ORG_ID"

# ---------------- PREP & STAGING ----------------
docker exec "$CONTAINER" mkdir -p "$CONTAINER_STAGING_DIR"
docker cp "$BACKUP_DIR/." "$CONTAINER:$CONTAINER_STAGING_DIR"
docker exec -u root "$CONTAINER" chown -R "$DB_USER" "$CONTAINER_STAGING_DIR"

# ---------------- HELPER FUNCTION ----------------
restore_table() {
  TABLE=$1
  SCHEMA=${2:-public}
  FILE="$CONTAINER_STAGING_DIR/${TABLE}.csv"

  if docker exec "$CONTAINER" test -f "$FILE"; then
    echo "📥 Merging $SCHEMA.$TABLE..."
    docker exec -i "$CONTAINER" psql -U "$DB_USER" "$DB" -v ON_ERROR_STOP=1 <<SQL
BEGIN;
CREATE TEMP TABLE tmp_table (LIKE $SCHEMA."$TABLE" INCLUDING ALL);
\\copy tmp_table FROM '$FILE' WITH (FORMAT csv, HEADER true);
INSERT INTO $SCHEMA."$TABLE" SELECT * FROM tmp_table ON CONFLICT (id) DO NOTHING;
DROP TABLE tmp_table;
COMMIT;
SQL
  else
    echo "⏭️ Skipping $TABLE (File not found)"
  fi
}

# ---------------- 1. AUTH USERS ----------------
echo "👤 Merging Auth Users (Strict Column Mapping)..."

docker exec -i "$CONTAINER" psql -U "$DB_USER" "$DB" -v ON_ERROR_STOP=1 <<SQL
BEGIN;

-- 1. Create temp table 
CREATE TEMP TABLE tmp_auth_users (LIKE auth.users INCLUDING ALL);

-- 2. Make the generated column a regular column in the TEMP table so COPY works
ALTER TABLE tmp_auth_users ALTER COLUMN confirmed_at DROP EXPRESSION IF EXISTS;

-- 3. Copy everything from CSV into Temp Table
\\copy tmp_auth_users FROM '$CONTAINER_STAGING_DIR/auth_users.csv' WITH (FORMAT csv, HEADER true, QUOTE '"', DELIMITER ',', NULL '');

-- 4. Get a list of all columns EXCEPT the generated one
-- Then insert ONLY those columns into the real table
DO \$$ 
DECLARE 
    cols text;
BEGIN
    SELECT string_agg(column_name, ', ') INTO cols
    FROM information_schema.columns 
    WHERE table_schema = 'auth' 
      AND table_name = 'users' 
      AND is_generated = 'NEVER'; -- This filters out 'confirmed_at'

    EXECUTE format('
        INSERT INTO auth.users (%s) 
        SELECT %s FROM tmp_auth_users 
        ON CONFLICT (id) DO NOTHING', cols, cols);
END \$$;

COMMIT;
SQL

# ---------------- 2. MERGE CORE (No Deletion) ----------------
echo "🔗 Merging Organizations, Members, and Workspaces..."
docker exec -i "$CONTAINER" psql -U "$DB_USER" "$DB" -v ON_ERROR_STOP=1 <<SQL
BEGIN;
-- Restore Organizations (Merge)
CREATE TEMP TABLE t_org (LIKE public.organizations INCLUDING ALL);
\\copy t_org FROM '$CONTAINER_STAGING_DIR/organizations.csv' CSV HEADER;
INSERT INTO public.organizations SELECT * FROM t_org ON CONFLICT (id) DO NOTHING;

-- Restore Workspaces (Merge)
CREATE TEMP TABLE t_ws (LIKE public.workspaces INCLUDING ALL);
\\copy t_ws FROM '$CONTAINER_STAGING_DIR/workspaces.csv' CSV HEADER;
INSERT INTO public.workspaces SELECT * FROM t_ws ON CONFLICT (id) DO NOTHING;

-- Restore Members (Merge)
CREATE TEMP TABLE t_mem (LIKE public.organization_members INCLUDING ALL);
\\copy t_mem FROM '$CONTAINER_STAGING_DIR/organization_members.csv' CSV HEADER;
INSERT INTO public.organization_members SELECT * FROM t_mem ON CONFLICT (id) DO NOTHING;
COMMIT;
SQL

# ---------------- 3. RESTORE REMAINING TABLES ----------------
# These already use the helper function which has ON CONFLICT DO NOTHING
restore_table invitations
restore_table mcp_servers
restore_table documents
restore_table mcp_tools
restore_table workspace_members
restore_table workspace_settings
restore_table workspace_keys
restore_table web_documents
restore_table widgets
restore_table query_history
restore_table workspace_mcp_servers
restore_table workspace_mcp_tools
restore_table kb_to_document

# ---------------- CLEANUP ----------------
docker exec "$CONTAINER" rm -rf "$CONTAINER_STAGING_DIR"
echo "✅ Data merge completed! 🎉"