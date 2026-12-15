/*
  Warnings:

  - A unique constraint covering the columns `[folderId]` on the table `Vehicle` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[albumFolderId]` on the table `Vehicle` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[docsFolderId]` on the table `Vehicle` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "Document" DROP CONSTRAINT "Document_vehicleId_fkey";

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "albumFolderId" TEXT,
ADD COLUMN     "docsFolderId" TEXT,
ADD COLUMN     "folderId" TEXT;

-- CreateTable
CREATE TABLE "VehicleVersion" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "engine" TEXT,
    "power" TEXT,
    "torque" TEXT,
    "traction" TEXT,
    "coverUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "albumFolderId" TEXT,
    "docsFolderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VehicleVersion_albumFolderId_key" ON "VehicleVersion"("albumFolderId");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleVersion_docsFolderId_key" ON "VehicleVersion"("docsFolderId");

-- CreateIndex
CREATE INDEX "VehicleVersion_vehicleId_idx" ON "VehicleVersion"("vehicleId");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_folderId_key" ON "Vehicle"("folderId");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_albumFolderId_key" ON "Vehicle"("albumFolderId");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_docsFolderId_key" ON "Vehicle"("docsFolderId");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleVersion" ADD CONSTRAINT "VehicleVersion_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
