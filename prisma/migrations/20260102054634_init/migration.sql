/*
  Warnings:

  - You are about to drop the column `mcpAuthToken` on the `mcp_servers` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "mcp_servers" DROP COLUMN "mcpAuthToken",
ADD COLUMN     "authentication" JSONB;
