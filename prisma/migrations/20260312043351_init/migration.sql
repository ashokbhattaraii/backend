-- AlterTable
ALTER TABLE "query_history" ADD COLUMN     "orgId" UUID;

-- CreateIndex
CREATE INDEX "query_history_orgId_createdAt_idx" ON "query_history"("orgId", "createdAt");

-- AddForeignKey
ALTER TABLE "query_history" ADD CONSTRAINT "query_history_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
