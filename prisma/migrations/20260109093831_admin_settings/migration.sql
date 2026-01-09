-- CreateTable
CREATE TABLE "settings" (
    "id" UUID NOT NULL,
    "systemPrompt" TEXT,
    "workspacePrompt" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);
