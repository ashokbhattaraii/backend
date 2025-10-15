/*
  Warnings:

  - You are about to drop the column `orgId` on the `documents` table. All the data in the column will be lost.
  - You are about to drop the column `orgId` on the `org_settings` table. All the data in the column will be lost.
  - You are about to drop the column `orgId` on the `organization_api_keys` table. All the data in the column will be lost.
  - You are about to drop the column `orgId` on the `query_history` table. All the data in the column will be lost.
  - You are about to drop the column `orgId` on the `user_organization_roles` table. All the data in the column will be lost.
  - You are about to drop the `organizations` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[workspaceId]` on the table `org_settings` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[userId,workspaceId]` on the table `user_organization_roles` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `workspaceId` to the `org_settings` table without a default value. This is not possible if the table is not empty.
  - Added the required column `workspaceId` to the `organization_api_keys` table without a default value. This is not possible if the table is not empty.
  - Added the required column `workspaceId` to the `query_history` table without a default value. This is not possible if the table is not empty.
  - Added the required column `workspaceId` to the `user_organization_roles` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."documents" DROP CONSTRAINT "documents_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."org_settings" DROP CONSTRAINT "org_settings_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."organization_api_keys" DROP CONSTRAINT "organization_api_keys_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."query_history" DROP CONSTRAINT "query_history_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."user_organization_roles" DROP CONSTRAINT "user_organization_roles_orgId_fkey";

-- DropIndex
DROP INDEX "public"."documents_orgId_status_idx";

-- DropIndex
DROP INDEX "public"."org_settings_orgId_key";

-- DropIndex
DROP INDEX "public"."organization_api_keys_orgId_idx";

-- DropIndex
DROP INDEX "public"."query_history_orgId_createdAt_idx";

-- DropIndex
DROP INDEX "public"."user_organization_roles_orgId_role_idx";

-- DropIndex
DROP INDEX "public"."user_organization_roles_userId_orgId_key";

-- AlterTable
ALTER TABLE "public"."documents" DROP COLUMN "orgId",
ADD COLUMN     "workspaceId" UUID;

-- AlterTable
ALTER TABLE "public"."org_settings" DROP COLUMN "orgId",
ADD COLUMN     "workspaceId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "public"."organization_api_keys" DROP COLUMN "orgId",
ADD COLUMN     "workspaceId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "public"."query_history" DROP COLUMN "orgId",
ADD COLUMN     "workspaceId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "public"."user_organization_roles" DROP COLUMN "orgId",
ADD COLUMN     "workspaceId" UUID NOT NULL;

-- DropTable
DROP TABLE "public"."organizations";

-- CreateTable
CREATE TABLE "public"."workspaces" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isPersonal" BOOLEAN NOT NULL DEFAULT false,
    "ownerId" UUID,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "workspaces_slug_key" ON "public"."workspaces"("slug");

-- CreateIndex
CREATE INDEX "documents_workspaceId_status_idx" ON "public"."documents"("workspaceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "org_settings_workspaceId_key" ON "public"."org_settings"("workspaceId");

-- CreateIndex
CREATE INDEX "organization_api_keys_workspaceId_idx" ON "public"."organization_api_keys"("workspaceId");

-- CreateIndex
CREATE INDEX "query_history_workspaceId_createdAt_idx" ON "public"."query_history"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "user_organization_roles_workspaceId_role_idx" ON "public"."user_organization_roles"("workspaceId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "user_organization_roles_userId_workspaceId_key" ON "public"."user_organization_roles"("userId", "workspaceId");

-- AddForeignKey
ALTER TABLE "public"."org_settings" ADD CONSTRAINT "org_settings_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_organization_roles" ADD CONSTRAINT "user_organization_roles_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."organization_api_keys" ADD CONSTRAINT "organization_api_keys_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."documents" ADD CONSTRAINT "documents_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."query_history" ADD CONSTRAINT "query_history_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
