-- CreateTable
CREATE TABLE "VehicleColor" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hex" TEXT,
    "coverUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "albumFolderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleColor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VehicleColor_albumFolderId_key" ON "VehicleColor"("albumFolderId");

-- CreateIndex
CREATE INDEX "VehicleColor_versionId_idx" ON "VehicleColor"("versionId");

-- AddForeignKey
ALTER TABLE "VehicleColor" ADD CONSTRAINT "VehicleColor_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "VehicleVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
