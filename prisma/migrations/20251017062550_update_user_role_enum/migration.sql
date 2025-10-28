/*
  Warnings:

  - The values [OWNER,ADMIN,MEMBER,VIEWER] on the enum `UserRole` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "public"."UserRole_new" AS ENUM ('ORG_ADMIN', 'ORG_MEMBER', 'WORKSPACE_ADMIN', 'WORKSPACE_MEMBER', 'WORKSPACE_VIEWER');
ALTER TABLE "public"."organization_members" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "public"."workspace_members" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "public"."workspace_members" ALTER COLUMN "role" TYPE "public"."UserRole_new" USING ("role"::text::"public"."UserRole_new");
ALTER TABLE "public"."organization_members" ALTER COLUMN "role" TYPE "public"."UserRole_new" USING ("role"::text::"public"."UserRole_new");
ALTER TABLE "public"."invitations" ALTER COLUMN "role" TYPE "public"."UserRole_new" USING ("role"::text::"public"."UserRole_new");
ALTER TYPE "public"."UserRole" RENAME TO "UserRole_old";
ALTER TYPE "public"."UserRole_new" RENAME TO "UserRole";
DROP TYPE "public"."UserRole_old";
ALTER TABLE "public"."organization_members" ALTER COLUMN "role" SET DEFAULT 'ORG_MEMBER';
ALTER TABLE "public"."workspace_members" ALTER COLUMN "role" SET DEFAULT 'WORKSPACE_MEMBER';
COMMIT;

-- AlterTable
ALTER TABLE "public"."organization_members" ALTER COLUMN "role" SET DEFAULT 'ORG_MEMBER';

-- AlterTable
ALTER TABLE "public"."workspace_members" ALTER COLUMN "role" SET DEFAULT 'WORKSPACE_MEMBER';
