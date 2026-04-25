-- Agregar campo slots (Json) a reservas para soportar múltiples horarios por reserva
ALTER TABLE "reservas" ADD COLUMN "slots" JSONB;
