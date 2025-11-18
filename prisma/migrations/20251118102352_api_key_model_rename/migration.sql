/*
  Warnings:

  - You are about to drop the `organization_api_keys` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."organization_api_keys" DROP CONSTRAINT "organization_api_keys_workspaceId_fkey";

-- DropTable
DROP TABLE "public"."organization_api_keys";

-- CreateTable
CREATE TABLE "public"."organization_keys" (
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

    CONSTRAINT "organization_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organization_keys_keyHash_key" ON "public"."organization_keys"("keyHash");

-- CreateIndex
CREATE INDEX "organization_keys_workspaceId_idx" ON "public"."organization_keys"("workspaceId");

-- CreateIndex
CREATE INDEX "organization_keys_keyHash_idx" ON "public"."organization_keys"("keyHash");

-- AddForeignKey
ALTER TABLE "public"."organization_keys" ADD CONSTRAINT "organization_keys_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
