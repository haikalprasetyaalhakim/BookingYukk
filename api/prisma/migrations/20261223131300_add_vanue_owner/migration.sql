/*
  Warnings:

  - Added the required column `ownerId` to the `vanues` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "vanues" ADD COLUMN     "ownerId" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "vanues" ADD CONSTRAINT "vanues_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
