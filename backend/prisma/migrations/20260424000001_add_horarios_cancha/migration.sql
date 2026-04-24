-- Agregar hora_inicio y hora_fin a canchas
ALTER TABLE "canchas" ADD COLUMN "hora_inicio" INTEGER NOT NULL DEFAULT 6;
ALTER TABLE "canchas" ADD COLUMN "hora_fin" INTEGER NOT NULL DEFAULT 23;

-- Crear tabla de tarifas horarias
CREATE TABLE "tarifas_horarias" (
    "id"          SERIAL PRIMARY KEY,
    "canchaId"    INTEGER NOT NULL,
    "hora_inicio" INTEGER NOT NULL,
    "hora_fin"    INTEGER NOT NULL,
    "precio"      DECIMAL(10,2) NOT NULL,
    "label"       TEXT,
    "activa"      BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "tarifas_horarias_canchaId_fkey"
        FOREIGN KEY ("canchaId") REFERENCES "canchas"("id") ON DELETE CASCADE
);

CREATE INDEX "tarifas_horarias_canchaId_idx" ON "tarifas_horarias"("canchaId");
