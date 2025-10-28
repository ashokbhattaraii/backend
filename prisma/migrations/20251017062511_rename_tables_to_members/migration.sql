/*
  Warnings:

  - You are about to drop the `user_organization_roles` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `user_workspace_roles` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."user_organization_roles" DROP CONSTRAINT "user_organization_roles_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."user_workspace_roles" DROP CONSTRAINT "user_workspace_roles_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."user_workspace_roles" DROP CONSTRAINT "user_workspace_roles_workspaceId_fkey";

-- DropTable
DROP TABLE "public"."user_organization_roles";

-- DropTable
DROP TABLE "public"."user_workspace_roles";

-- CreateTable
CREATE TABLE "public"."workspace_members" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "orgId" UUID,
    "role" "public"."UserRole" NOT NULL DEFAULT 'MEMBER',
    "invitedBy" UUID,
    "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "workspace_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."organization_members" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "role" "public"."UserRole" NOT NULL DEFAULT 'MEMBER',
    "invitedBy" UUID,
    "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workspace_members_workspaceId_role_idx" ON "public"."workspace_members"("workspaceId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_members_userId_workspaceId_key" ON "public"."workspace_members"("userId", "workspaceId");

-- CreateIndex
CREATE INDEX "organization_members_orgId_role_idx" ON "public"."organization_members"("orgId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_userId_orgId_key" ON "public"."organization_members"("userId", "orgId");

-- AddForeignKey
ALTER TABLE "public"."workspace_members" ADD CONSTRAINT "workspace_members_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."workspace_members" ADD CONSTRAINT "workspace_members_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."organization_members" ADD CONSTRAINT "organization_members_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
