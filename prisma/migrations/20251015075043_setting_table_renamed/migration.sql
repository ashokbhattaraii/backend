/*
  Warnings:

  - You are about to drop the `org_settings` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."org_settings" DROP CONSTRAINT "org_settings_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."org_settings" DROP CONSTRAINT "org_settings_workspaceId_fkey";

-- DropTable
DROP TABLE "public"."org_settings";

-- CreateTable
CREATE TABLE "public"."workspace_settings" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "orgId" UUID,
    "systemPrompt" TEXT NOT NULL DEFAULT 'You are a helpful AI assistant that answers questions based on the provided context. Follow these guidelines:
1. Use only the information provided in the context below
2. If you cannot find relevant information in the context, say so clearly
3. Be concise but comprehensive in your answers
4. Cite specific parts of the context when possible
5. If the context is insufficient, explain what additional information would be helpful',
    "embeddingModel" VARCHAR(100) NOT NULL DEFAULT 'nomic-embed-text:latest',
    "llmModel" VARCHAR(100) NOT NULL DEFAULT 'llama3.1:latest',
    "maxTokensPerQuery" INTEGER NOT NULL DEFAULT 4000,
    "temperature" REAL NOT NULL DEFAULT 0.7,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "workspace_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "workspace_settings_workspaceId_key" ON "public"."workspace_settings"("workspaceId");

-- AddForeignKey
ALTER TABLE "public"."workspace_settings" ADD CONSTRAINT "workspace_settings_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."workspace_settings" ADD CONSTRAINT "workspace_settings_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
