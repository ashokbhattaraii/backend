/*
  Warnings:

  - A unique constraint covering the columns `[url]` on the table `mcp_servers` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "mcp_servers_url_key" ON "mcp_servers"("url");
