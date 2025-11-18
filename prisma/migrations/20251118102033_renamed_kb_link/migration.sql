/*
  Warnings:

  - You are about to drop the `global_document_status` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."global_document_status" DROP CONSTRAINT "global_document_status_documentId_fkey";

-- DropForeignKey
ALTER TABLE "public"."global_document_status" DROP CONSTRAINT "global_document_status_workspaceId_fkey";

-- DropTable
DROP TABLE "public"."global_document_status";

-- CreateTable
CREATE TABLE "public"."kb_to_document" (
    "id" TEXT NOT NULL,
    "workspaceId" UUID NOT NULL,
    "documentId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "kb_to_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kb_to_document_workspaceId_documentId_key" ON "public"."kb_to_document"("workspaceId", "documentId");

-- AddForeignKey
ALTER TABLE "public"."kb_to_document" ADD CONSTRAINT "kb_to_document_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."kb_to_document" ADD CONSTRAINT "kb_to_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "public"."documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
