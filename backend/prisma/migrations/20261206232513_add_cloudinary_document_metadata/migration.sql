/*
  Warnings:

  - A unique constraint covering the columns `[cloudinaryPublicId]` on the table `StudentDocument` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[cloudinaryAssetId]` on the table `StudentDocument` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "DocumentStorageProvider" AS ENUM ('LOCAL', 'CLOUDINARY');

-- AlterTable
ALTER TABLE "StudentDocument" ADD COLUMN     "cloudinaryAssetId" TEXT,
ADD COLUMN     "cloudinaryDeliveryType" TEXT,
ADD COLUMN     "cloudinaryPublicId" TEXT,
ADD COLUMN     "cloudinaryResourceType" TEXT,
ADD COLUMN     "fileFormat" TEXT,
ADD COLUMN     "storageProvider" "DocumentStorageProvider" NOT NULL DEFAULT 'LOCAL',
ALTER COLUMN "fileUrl" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "StudentDocument_cloudinaryPublicId_key" ON "StudentDocument"("cloudinaryPublicId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentDocument_cloudinaryAssetId_key" ON "StudentDocument"("cloudinaryAssetId");
