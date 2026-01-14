/*
  Warnings:

  - You are about to drop the `webdocuments` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "webdocuments" DROP CONSTRAINT "webdocuments_workspaceId_fkey";

-- DropTable
DROP TABLE "webdocuments";

-- CreateTable
CREATE TABLE "web_documents" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "status" "DocumentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "web_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "web_documents_workspaceId_idx" ON "web_documents"("workspaceId");

-- CreateIndex
CREATE INDEX "web_documents_url_idx" ON "web_documents"("url");

-- CreateIndex
CREATE UNIQUE INDEX "web_documents_workspaceId_url_key" ON "web_documents"("workspaceId", "url");

-- AddForeignKey
ALTER TABLE "web_documents" ADD CONSTRAINT "web_documents_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
