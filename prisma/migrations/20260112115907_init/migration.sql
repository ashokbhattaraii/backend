-- CreateTable
CREATE TABLE "webdocuments" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "webdocuments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "webdocuments_workspaceId_idx" ON "webdocuments"("workspaceId");

-- CreateIndex
CREATE INDEX "webdocuments_url_idx" ON "webdocuments"("url");

-- CreateIndex
CREATE UNIQUE INDEX "webdocuments_workspaceId_url_key" ON "webdocuments"("workspaceId", "url");

-- AddForeignKey
ALTER TABLE "webdocuments" ADD CONSTRAINT "webdocuments_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
