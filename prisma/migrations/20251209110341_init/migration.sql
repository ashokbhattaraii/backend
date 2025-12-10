-- AlterTable
ALTER TABLE "workspace_settings" ADD COLUMN     "apiKey" TEXT,
ADD COLUMN     "provider" VARCHAR(50) NOT NULL DEFAULT 'ollama';
