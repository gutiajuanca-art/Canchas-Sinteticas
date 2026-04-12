-- CreateEnum
CREATE TYPE "EstadoReserva" AS ENUM ('pendiente_pago', 'validando', 'confirmada', 'rechazada');

-- CreateTable
CREATE TABLE "canchas" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "precio_por_hora" DECIMAL(10,2) NOT NULL,
    "yape_numero" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canchas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservas" (
    "id" SERIAL NOT NULL,
    "cancha_id" INTEGER NOT NULL,
    "cliente_nombre" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "hora_inicio" INTEGER NOT NULL,
    "hora_fin" INTEGER NOT NULL,
    "estado" "EstadoReserva" NOT NULL DEFAULT 'pendiente_pago',
    "monto" DECIMAL(10,2) NOT NULL,
    "comprobante_url" TEXT,
    "notas" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reservas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reservas_cancha_id_idx" ON "reservas"("cancha_id");
CREATE INDEX "reservas_fecha_idx" ON "reservas"("fecha");
CREATE INDEX "reservas_hora_inicio_idx" ON "reservas"("hora_inicio");
CREATE INDEX "reservas_cancha_id_fecha_idx" ON "reservas"("cancha_id", "fecha");

-- AddForeignKey
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_cancha_id_fkey" FOREIGN KEY ("cancha_id") REFERENCES "canchas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
