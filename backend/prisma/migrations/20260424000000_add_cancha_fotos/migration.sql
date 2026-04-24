-- AlterTable: Add fotos array to canchas
ALTER TABLE "canchas" ADD COLUMN "fotos" TEXT[] NOT NULL DEFAULT '{}';
