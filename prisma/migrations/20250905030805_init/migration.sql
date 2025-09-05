-- CreateEnum
CREATE TYPE "public"."UserRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "public"."DocumentStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED', 'DELETED');

-- CreateTable
CREATE TABLE "public"."organizations" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isPersonal" BOOLEAN NOT NULL DEFAULT false,
    "ownerId" UUID,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."org_settings" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "driveFolderId" VARCHAR(255),
    "driveServiceAccountKey" JSONB,
    "embeddingModel" VARCHAR(100) NOT NULL DEFAULT 'nomic-embed-text:latest',
    "llmModel" VARCHAR(100) NOT NULL DEFAULT 'llama3.1:latest',
    "maxTokensPerQuery" INTEGER NOT NULL DEFAULT 4000,
    "temperature" REAL NOT NULL DEFAULT 0.7,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "org_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_organization_roles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "role" "public"."UserRole" NOT NULL DEFAULT 'VIEWER',
    "invitedBy" UUID,
    "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "user_organization_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."organization_api_keys" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "keyHash" VARCHAR(255) NOT NULL,
    "prefix" VARCHAR(20) NOT NULL,
    "permissions" JSONB NOT NULL DEFAULT '{"read": true, "write": false}',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMPTZ,
    "lastUsedAt" TIMESTAMPTZ,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."documents" (
    "id" TEXT NOT NULL,
    "orgId" UUID NOT NULL,
    "fileName" VARCHAR(500) NOT NULL,
    "driveFileId" VARCHAR(255),
    "url" TEXT NOT NULL,
    "status" "public"."DocumentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."query_history" (
    "id" TEXT NOT NULL,
    "orgId" UUID NOT NULL,
    "userId" UUID,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "confidence" REAL,
    "sourceDocuments" TEXT[],
    "contextTokens" INTEGER,
    "processingTimeMs" INTEGER,
    "totalTokensUsed" INTEGER,
    "cost" DECIMAL(10,4),
    "userRating" SMALLINT,
    "userFeedback" TEXT,
    "ipAddress" INET,
    "userAgent" TEXT,
    "apiKeyId" UUID,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "query_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "public"."organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "org_settings_orgId_key" ON "public"."org_settings"("orgId");

-- CreateIndex
CREATE INDEX "user_organization_roles_orgId_role_idx" ON "public"."user_organization_roles"("orgId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "user_organization_roles_userId_orgId_key" ON "public"."user_organization_roles"("userId", "orgId");

-- CreateIndex
CREATE UNIQUE INDEX "organization_api_keys_keyHash_key" ON "public"."organization_api_keys"("keyHash");

-- CreateIndex
CREATE INDEX "organization_api_keys_orgId_idx" ON "public"."organization_api_keys"("orgId");

-- CreateIndex
CREATE INDEX "organization_api_keys_keyHash_idx" ON "public"."organization_api_keys"("keyHash");

-- CreateIndex
CREATE INDEX "documents_orgId_status_idx" ON "public"."documents"("orgId", "status");

-- CreateIndex
CREATE INDEX "documents_driveFileId_idx" ON "public"."documents"("driveFileId");

-- CreateIndex
CREATE INDEX "query_history_orgId_createdAt_idx" ON "public"."query_history"("orgId", "createdAt");

-- CreateIndex
CREATE INDEX "query_history_userId_idx" ON "public"."query_history"("userId");

-- AddForeignKey
ALTER TABLE "public"."org_settings" ADD CONSTRAINT "org_settings_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_organization_roles" ADD CONSTRAINT "user_organization_roles_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."organization_api_keys" ADD CONSTRAINT "organization_api_keys_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."documents" ADD CONSTRAINT "documents_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."query_history" ADD CONSTRAINT "query_history_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
