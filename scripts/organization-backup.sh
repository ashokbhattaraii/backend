#!/bin/bash
set -euo pipefail

# ---------------- CONFIG ----------------
ORG_ID="${1:-}"
CONTAINER="${2:-supabase_container_name}"
DB="${3:-db_name}"
DB_USER="${4:-db_user}"

if [ -z "$ORG_ID" ]; then
  echo "Usage: ./backup_org.sh <organization_id> [container] [db] [db_user]"
  exit 1
fi

# # ---------------- FIND ORG ID ----------------
# ORG_ID=$(docker exec $CONTAINER \
# psql -U $DB_USER $DB -t -c "
# SELECT o.id
# FROM organizations o
# LEFT JOIN organization_members om ON om.\"orgId\" = o.id
# LEFT JOIN auth.users u ON u.id = om.\"userId\"
# WHERE o.name = '$INPUT' OR u.email = '$INPUT'
# LIMIT 1;
# " | xargs)

# if [ -z "$ORG_ID" ]; then
#   echo "Organization not found"
#   exit 1
# fi
# ---------------- VALIDATE ORG EXISTS ----------------
EXISTS=$(docker exec "$CONTAINER" \
psql -U "$DB_USER" "$DB" -t -c "
SELECT 1 FROM public.organizations WHERE id = '$ORG_ID';
" | xargs)

if [ -z "$EXISTS" ]; then
  echo "❌ Organization not found for ID: $ORG_ID"
  exit 1
fi

echo "✅ Found organization ID: $ORG_ID"
echo "✅ Backing up organization ID: $ORG_ID"

# ---------------- FOLDER SETUP ----------------
DATE=$(date +%Y-%m-%d_%H-%M-%S)
BACKUP_DIR="../backups/org_${ORG_ID}_${DATE}"

mkdir -p "$BACKUP_DIR"

# ---------------- HELPERS ----------------

# For tables with an "orgId" column
copy_org_table () {
  TABLE=$1
  COLUMN=$2
  echo "📦 Backing up $TABLE..."
  docker exec $CONTAINER psql -U $DB_USER $DB -c "
  COPY (
    SELECT * FROM public.\"$TABLE\" WHERE \"$COLUMN\" = '$ORG_ID'
  ) TO STDOUT WITH CSV HEADER
  " > "$BACKUP_DIR/${TABLE}.csv"
}

# For tables with a "workspaceId" column (filtered via the Org's workspaces)
copy_workspace_table () {
  TABLE=$1
  echo "🧩 Backing up $TABLE..."
  docker exec $CONTAINER psql -U $DB_USER $DB -c "
  COPY (
    SELECT * FROM public.\"$TABLE\" 
    WHERE \"workspaceId\" IN (SELECT id FROM public.workspaces WHERE \"orgId\" = '$ORG_ID')
  ) TO STDOUT WITH CSV HEADER
  " > "$BACKUP_DIR/${TABLE}.csv"
}

# ---------------- SCHEMA BACKUP ----------------
docker exec $CONTAINER pg_dump \
  -U $DB_USER \
  --schema-only \
  --no-owner \
  --no-privileges \
  $DB > "$BACKUP_DIR/schema.sql"

# ---------------- MCP SERVER & TOOLS (Multi-level) ----------------

echo "📦 Backing up mcp_servers (via workspace links)..."
docker exec $CONTAINER psql -U $DB_USER $DB -c "
COPY (
  SELECT * FROM public.mcp_servers 
  WHERE id IN (
    SELECT \"mcpServerId\" FROM public.workspace_mcp_servers 
    WHERE \"workspaceId\" IN (
      SELECT id FROM public.workspaces WHERE \"orgId\" = '$ORG_ID'
    )
  )
) TO STDOUT WITH CSV HEADER
" > "$BACKUP_DIR/mcp_servers.csv"

echo "🛠️ Backing up mcp_tools (linked to those servers)..."
docker exec $CONTAINER psql -U $DB_USER $DB -c "
COPY (
  SELECT * FROM public.mcp_tools 
  WHERE \"mcpServerId\" IN (
    SELECT id FROM public.mcp_servers 
    WHERE id IN (
      SELECT \"mcpServerId\" FROM public.workspace_mcp_servers 
      WHERE \"workspaceId\" IN (
        SELECT id FROM public.workspaces WHERE \"orgId\" = '$ORG_ID'
      )
    )
  )
) TO STDOUT WITH CSV HEADER
" > "$BACKUP_DIR/mcp_tools.csv"

# ---------------- DATA BACKUPS ----------------

# 1. Core Org Tables
copy_org_table organizations id
copy_org_table organization_members orgId
copy_org_table workspaces orgId
copy_org_table invitations orgId

# 2. Workspace Related Tables
copy_workspace_table workspace_members
copy_workspace_table workspace_settings
copy_workspace_table workspace_keys
copy_workspace_table workspace_mcp_servers
copy_workspace_table workspace_mcp_tools
copy_workspace_table documents
copy_workspace_table web_documents
copy_workspace_table widgets
copy_workspace_table query_history


# 3. Tables linked via Documents (Special Case)
echo "📑 Backing up kb_to_document..."
docker exec $CONTAINER psql -U $DB_USER $DB -c "
COPY (
  SELECT * FROM public.kb_to_document 
  WHERE \"documentId\" IN (
    SELECT id FROM public.documents WHERE \"workspaceId\" IN (
      SELECT id FROM public.workspaces WHERE \"orgId\" = '$ORG_ID'
    )
  )
) TO STDOUT WITH CSV HEADER
" > "$BACKUP_DIR/kb_to_document.csv"

# ---------------- AUTH USERS ----------------
docker exec $CONTAINER psql -U $DB_USER $DB -c "
COPY (
  SELECT u.*
  FROM auth.users u
  JOIN organization_members om ON om.\"userId\" = u.id
  WHERE om.\"orgId\" = '$ORG_ID'
) TO STDOUT WITH CSV HEADER
" > "$BACKUP_DIR/auth_users.csv"

# ---------------- DONE ----------------
echo "🎉 Backup completed: $BACKUP_DIR"
