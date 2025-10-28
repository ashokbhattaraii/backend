/*
  Warnings:

  - You are about to drop the column `isPersonal` on the `workspaces` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."workspaces" DROP COLUMN "isPersonal";
