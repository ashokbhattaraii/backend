/*
  Warnings:

  - Made the column `ownerId` on table `workspaces` required. This step will fail if there are existing NULL values in that column.
  - Made the column `orgId` on table `workspaces` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "public"."workspaces" DROP CONSTRAINT "workspaces_orgId_fkey";

-- AlterTable
ALTER TABLE "workspaces" ALTER COLUMN "ownerId" SET NOT NULL,
ALTER COLUMN "orgId" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
