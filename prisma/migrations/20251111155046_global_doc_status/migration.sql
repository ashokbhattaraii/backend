-- CreateTable
CREATE TABLE "public"."global_document_status" (
    "id" TEXT NOT NULL,
    "workspaceId" UUID NOT NULL,
    "documentId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "global_document_status_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "global_document_status_workspaceId_documentId_key" ON "public"."global_document_status"("workspaceId", "documentId");

-- AddForeignKey
ALTER TABLE "public"."global_document_status" ADD CONSTRAINT "global_document_status_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."global_document_status" ADD CONSTRAINT "global_document_status_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "public"."documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
