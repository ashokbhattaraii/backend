-- AlterTable
ALTER TABLE "public"."org_settings" ALTER COLUMN "embeddingModel" SET DEFAULT 'nomic-embed-text:latest',
ALTER COLUMN "llmModel" SET DEFAULT 'llama3.1:latest';
