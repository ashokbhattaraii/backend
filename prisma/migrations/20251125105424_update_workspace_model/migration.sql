-- AlterTable
ALTER TABLE "public"."workspaces" ADD COLUMN     "botName" TEXT NOT NULL DEFAULT 'Rumsan AI',
ADD COLUMN     "sector" VARCHAR(100);
