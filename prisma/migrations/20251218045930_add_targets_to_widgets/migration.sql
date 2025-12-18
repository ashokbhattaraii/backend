-- AlterTable
ALTER TABLE "widgets" ADD COLUMN     "targets" TEXT[] DEFAULT ARRAY[]::TEXT[];
