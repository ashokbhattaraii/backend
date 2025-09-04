/*
  Warnings:

  - Added the required column `url` to the `documents` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "public"."documents" ADD COLUMN     "url" TEXT NOT NULL;
