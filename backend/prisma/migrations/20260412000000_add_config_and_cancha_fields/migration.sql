-- AlterTable: Add new optional fields to canchas
ALTER TABLE "canchas" ADD COLUMN "descripcion" TEXT;
ALTER TABLE "canchas" ADD COLUMN "capacidad" TEXT;
ALTER TABLE "canchas" ADD COLUMN "deportes" TEXT;
ALTER TABLE "canchas" ADD COLUMN "dimensiones" TEXT;
ALTER TABLE "canchas" ADD COLUMN "foto_url" TEXT;

-- CreateIndex: telefono index on reservas for mis-reservas lookups
CREATE INDEX "reservas_telefono_idx" ON "reservas"("telefono");

-- CreateTable: configuracion (clave-valor store)
CREATE TABLE "configuracion" (
    "id" SERIAL NOT NULL,
    "clave" TEXT NOT NULL,
    "valor" TEXT NOT NULL,
    "descripcion" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "configuracion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "configuracion_clave_key" ON "configuracion"("clave");
