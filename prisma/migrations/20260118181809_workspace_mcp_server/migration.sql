-- CreateEnum
CREATE TYPE "McpServerType" AS ENUM ('INTERNAL', 'EXTERNAL');

-- AlterTable
ALTER TABLE "mcp_servers" ADD COLUMN     "description" TEXT,
ADD COLUMN     "type" "McpServerType" NOT NULL DEFAULT 'INTERNAL';

-- AlterTable
ALTER TABLE "workspace_settings" ALTER COLUMN "provider" SET DEFAULT 'rumsan_ai';

-- CreateTable
CREATE TABLE "workspace_mcp_servers" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "mcpServerId" UUID NOT NULL,
    "authentication" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "workspace_mcp_servers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workspace_mcp_servers_workspaceId_isActive_idx" ON "workspace_mcp_servers"("workspaceId", "isActive");

-- CreateIndex
CREATE INDEX "workspace_mcp_servers_mcpServerId_idx" ON "workspace_mcp_servers"("mcpServerId");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_mcp_servers_workspaceId_mcpServerId_key" ON "workspace_mcp_servers"("workspaceId", "mcpServerId");

-- AddForeignKey
ALTER TABLE "workspace_mcp_servers" ADD CONSTRAINT "workspace_mcp_servers_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_mcp_servers" ADD CONSTRAINT "workspace_mcp_servers_mcpServerId_fkey" FOREIGN KEY ("mcpServerId") REFERENCES "mcp_servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
