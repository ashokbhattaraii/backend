/*
  Warnings:

  - You are about to drop the column `workspaceId` on the `user_organization_roles` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userId,orgId]` on the table `user_organization_roles` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `orgId` to the `user_organization_roles` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."user_organization_roles" DROP CONSTRAINT "user_organization_roles_workspaceId_fkey";

-- DropIndex
DROP INDEX "public"."user_organization_roles_userId_workspaceId_key";

-- DropIndex
DROP INDEX "public"."user_organization_roles_workspaceId_role_idx";

-- AlterTable
ALTER TABLE "public"."org_settings" ADD COLUMN     "orgId" UUID;

-- AlterTable
ALTER TABLE "public"."user_organization_roles" DROP COLUMN "workspaceId",
ADD COLUMN     "orgId" UUID NOT NULL;

-- CreateTable
CREATE TABLE "public"."user_workspace_roles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "orgId" UUID,
    "role" "public"."UserRole" NOT NULL DEFAULT 'VIEWER',
    "invitedBy" UUID,
    "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "user_workspace_roles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_workspace_roles_workspaceId_role_idx" ON "public"."user_workspace_roles"("workspaceId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "user_workspace_roles_userId_workspaceId_key" ON "public"."user_workspace_roles"("userId", "workspaceId");

-- CreateIndex
CREATE INDEX "user_organization_roles_orgId_role_idx" ON "public"."user_organization_roles"("orgId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "user_organization_roles_userId_orgId_key" ON "public"."user_organization_roles"("userId", "orgId");

-- AddForeignKey
ALTER TABLE "public"."org_settings" ADD CONSTRAINT "org_settings_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_workspace_roles" ADD CONSTRAINT "user_workspace_roles_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_workspace_roles" ADD CONSTRAINT "user_workspace_roles_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_organization_roles" ADD CONSTRAINT "user_organization_roles_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
