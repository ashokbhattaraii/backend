/*
  Warnings:

  - You are about to drop the `OrgSettings` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Organization` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `QueryHistory` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `UserOrganizationRole` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "public"."UserRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "public"."DocumentStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED', 'DELETED');

-- DropForeignKey
ALTER TABLE "public"."Document" DROP CONSTRAINT "Document_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."OrgSettings" DROP CONSTRAINT "OrgSettings_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."QueryHistory" DROP CONSTRAINT "QueryHistory_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."QueryHistory" DROP CONSTRAINT "QueryHistory_userId_fkey";

-- DropForeignKey
ALTER TABLE "public"."UserOrganizationRole" DROP CONSTRAINT "UserOrganizationRole_orgId_fkey";

-- DropForeignKey
ALTER TABLE "public"."UserOrganizationRole" DROP CONSTRAINT "UserOrganizationRole_userId_fkey";

-- DropTable
DROP TABLE "public"."OrgSettings";

-- DropTable
DROP TABLE "public"."Organization";

-- DropTable
DROP TABLE "public"."QueryHistory";

-- DropTable
DROP TABLE "public"."User";

-- DropTable
DROP TABLE "public"."UserOrganizationRole";

-- CreateTable
CREATE TABLE "public"."organizations" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."org_settings" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "driveFolderId" VARCHAR(255),
    "driveServiceAccountKey" JSONB,
    "embeddingModel" VARCHAR(100) NOT NULL DEFAULT 'text-embedding-3-small',
    "llmModel" VARCHAR(100) NOT NULL DEFAULT 'gpt-4',
    "maxTokensPerQuery" INTEGER NOT NULL DEFAULT 4000,
    "temperature" REAL NOT NULL DEFAULT 0.7,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "org_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "firstName" VARCHAR(100),
    "lastName" VARCHAR(100),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "lastLoginAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_organization_roles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "role" "public"."UserRole" NOT NULL DEFAULT 'VIEWER',
    "invitedBy" TEXT,
    "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "user_organization_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" VARCHAR(255) NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" INET,
    "userAgent" TEXT,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."organization_api_keys" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "keyHash" VARCHAR(255) NOT NULL,
    "prefix" VARCHAR(20) NOT NULL,
    "permissions" JSONB NOT NULL DEFAULT '{"read": true, "write": false}',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMPTZ,
    "lastUsedAt" TIMESTAMPTZ,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."query_history" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "userId" TEXT,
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
    "apiKeyId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "query_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."audit_logs" (
    "id" TEXT NOT NULL,
    "orgId" TEXT,
    "userId" TEXT,
    "action" VARCHAR(100) NOT NULL,
    "resource" VARCHAR(100) NOT NULL,
    "resourceId" VARCHAR(100),
    "metadata" JSONB,
    "ipAddress" INET,
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "public"."organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "org_settings_orgId_key" ON "public"."org_settings"("orgId");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "public"."users"("email");

-- CreateIndex
CREATE INDEX "user_organization_roles_orgId_role_idx" ON "public"."user_organization_roles"("orgId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "user_organization_roles_userId_orgId_key" ON "public"."user_organization_roles"("userId", "orgId");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_token_key" ON "public"."user_sessions"("token");

-- CreateIndex
CREATE INDEX "user_sessions_token_idx" ON "public"."user_sessions"("token");

-- CreateIndex
CREATE INDEX "user_sessions_userId_idx" ON "public"."user_sessions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "organization_api_keys_keyHash_key" ON "public"."organization_api_keys"("keyHash");

-- CreateIndex
CREATE INDEX "organization_api_keys_orgId_idx" ON "public"."organization_api_keys"("orgId");

-- CreateIndex
CREATE INDEX "organization_api_keys_keyHash_idx" ON "public"."organization_api_keys"("keyHash");

-- CreateIndex
CREATE INDEX "query_history_orgId_createdAt_idx" ON "public"."query_history"("orgId", "createdAt");

-- CreateIndex
CREATE INDEX "query_history_userId_idx" ON "public"."query_history"("userId");

-- CreateIndex
CREATE INDEX "audit_logs_orgId_createdAt_idx" ON "public"."audit_logs"("orgId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_userId_createdAt_idx" ON "public"."audit_logs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_action_resource_idx" ON "public"."audit_logs"("action", "resource");

-- AddForeignKey
ALTER TABLE "public"."org_settings" ADD CONSTRAINT "org_settings_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_organization_roles" ADD CONSTRAINT "user_organization_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_organization_roles" ADD CONSTRAINT "user_organization_roles_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_sessions" ADD CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."organization_api_keys" ADD CONSTRAINT "organization_api_keys_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."query_history" ADD CONSTRAINT "query_history_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."query_history" ADD CONSTRAINT "query_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
