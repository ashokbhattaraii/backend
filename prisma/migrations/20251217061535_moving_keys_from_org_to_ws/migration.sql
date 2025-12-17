/*
  Warnings:

  - You are about to drop the `organization_keys` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "organization_keys" DROP CONSTRAINT "organization_keys_workspaceId_fkey";

-- DropTable
DROP TABLE "organization_keys";

-- CreateTable
CREATE TABLE "workspace_keys" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "keyHash" VARCHAR(255) NOT NULL,
    "prefix" VARCHAR(20) NOT NULL,
    "permissions" JSONB NOT NULL DEFAULT '{"read": true, "write": false}',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMPTZ,
    "lastUsedAt" TIMESTAMPTZ,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workspace_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "workspace_keys_keyHash_key" ON "workspace_keys"("keyHash");

-- CreateIndex
CREATE INDEX "workspace_keys_workspaceId_idx" ON "workspace_keys"("workspaceId");

-- CreateIndex
CREATE INDEX "workspace_keys_keyHash_idx" ON "workspace_keys"("keyHash");

-- AddForeignKey
ALTER TABLE "workspace_keys" ADD CONSTRAINT "workspace_keys_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
