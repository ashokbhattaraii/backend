-- CreateEnum
CREATE TYPE "OnboardingStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateTable
CREATE TABLE "onboarding_progress" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "currentStep" INTEGER NOT NULL DEFAULT 1,
    "formData" JSONB NOT NULL DEFAULT '{}',
    "organizationId" UUID,
    "workspaceId" UUID,
    "documentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "OnboardingStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "onboarding_progress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "onboarding_progress_userId_status_idx" ON "onboarding_progress"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_progress_userId_key" ON "onboarding_progress"("userId");
