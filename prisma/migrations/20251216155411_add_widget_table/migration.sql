-- CreateEnum
CREATE TYPE "WidgetService" AS ENUM ('slack', 'messenger', 'whatsapp', 'discord', 'teams', 'telegram');

-- CreateTable
CREATE TABLE "widgets" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "service" "WidgetService" NOT NULL,
    "credentials" JSONB NOT NULL,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "widgets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "widgets_workspaceId_status_idx" ON "widgets"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "widgets_service_idx" ON "widgets"("service");

-- CreateIndex
CREATE UNIQUE INDEX "widgets_workspaceId_service_key" ON "widgets"("workspaceId", "service");

-- AddForeignKey
ALTER TABLE "widgets" ADD CONSTRAINT "widgets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
