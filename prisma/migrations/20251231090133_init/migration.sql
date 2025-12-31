/*
  Warnings:

  - A unique constraint covering the columns `[sectorName]` on the table `mcp_servers` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "mcp_servers_sectorName_key" ON "mcp_servers"("sectorName");
