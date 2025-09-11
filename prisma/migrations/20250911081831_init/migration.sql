/*
  Warnings:

  - You are about to drop the column `driveFolderId` on the `org_settings` table. All the data in the column will be lost.
  - You are about to drop the column `driveServiceAccountKey` on the `org_settings` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."org_settings" DROP COLUMN "driveFolderId",
DROP COLUMN "driveServiceAccountKey",
ADD COLUMN     "systemPrompt" TEXT NOT NULL DEFAULT 'You are a helpful AI assistant that answers questions based on the provided context. Follow these guidelines:
1. Use only the information provided in the context below
2. If you cannot find relevant information in the context, say so clearly
3. Be concise but comprehensive in your answers
4. Cite specific parts of the context when possible
5. If the context is insufficient, explain what additional information would be helpful';
