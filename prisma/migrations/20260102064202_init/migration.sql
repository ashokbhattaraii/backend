/*
  Warnings:

  - Made the column `sectorName` on table `mcp_servers` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "mcp_servers" ALTER COLUMN "sectorName" SET NOT NULL;
