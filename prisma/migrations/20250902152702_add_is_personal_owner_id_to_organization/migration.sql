-- AlterTable
ALTER TABLE "public"."organizations" ADD COLUMN     "isPersonal" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ownerId" TEXT;
