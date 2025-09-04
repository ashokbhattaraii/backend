/*
  Warnings:

  - You are about to drop the `Document` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."Document" DROP CONSTRAINT "Document_orgId_fkey";

-- DropTable
DROP TABLE "public"."Document";

-- CreateTable
CREATE TABLE "public"."documents" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "fileName" VARCHAR(500) NOT NULL,
    "driveFileId" VARCHAR(255),
    "status" "public"."DocumentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "documents_orgId_status_idx" ON "public"."documents"("orgId", "status");

-- CreateIndex
CREATE INDEX "documents_driveFileId_idx" ON "public"."documents"("driveFileId");

-- AddForeignKey
ALTER TABLE "public"."documents" ADD CONSTRAINT "documents_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
