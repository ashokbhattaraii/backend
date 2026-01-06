-- CreateTable
CREATE TABLE "mcp_tools" (
    "id" UUID NOT NULL,
    "mcpServerId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "mcp_tools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspace_mcp_tools" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "mcpToolId" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "workspace_mcp_tools_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mcp_tools_mcpServerId_idx" ON "mcp_tools"("mcpServerId");

-- CreateIndex
CREATE INDEX "mcp_tools_isActive_idx" ON "mcp_tools"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "mcp_tools_name_mcpServerId_key" ON "mcp_tools"("name", "mcpServerId");

-- CreateIndex
CREATE INDEX "workspace_mcp_tools_workspaceId_enabled_idx" ON "workspace_mcp_tools"("workspaceId", "enabled");

-- CreateIndex
CREATE INDEX "workspace_mcp_tools_mcpToolId_idx" ON "workspace_mcp_tools"("mcpToolId");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_mcp_tools_workspaceId_mcpToolId_key" ON "workspace_mcp_tools"("workspaceId", "mcpToolId");

-- AddForeignKey
ALTER TABLE "mcp_tools" ADD CONSTRAINT "mcp_tools_mcpServerId_fkey" FOREIGN KEY ("mcpServerId") REFERENCES "mcp_servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_mcp_tools" ADD CONSTRAINT "workspace_mcp_tools_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_mcp_tools" ADD CONSTRAINT "workspace_mcp_tools_mcpToolId_fkey" FOREIGN KEY ("mcpToolId") REFERENCES "mcp_tools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
