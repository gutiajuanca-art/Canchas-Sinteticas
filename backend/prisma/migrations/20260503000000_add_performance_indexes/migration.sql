-- Indices de rendimiento: Fase 2 optimización
-- Todos usan IF NOT EXISTS para ser idempotentes (safe to re-run)

-- reservas.estado: filtrado constante en listarTodas, getDisponibilidad, aprobar
CREATE INDEX IF NOT EXISTS "reservas_estado_idx" ON "reservas"("estado");

-- reservas.user_id: JOIN con users en aprobar, canjearPuntos
CREATE INDEX IF NOT EXISTS "reservas_user_id_idx" ON "reservas"("user_id");

-- push_subscriptions.isAdmin: sendToAdmins filtra por isAdmin=true en cada reserva creada
CREATE INDEX IF NOT EXISTS "push_subscriptions_isAdmin_idx" ON "push_subscriptions"("isAdmin");

-- tarifas_horarias.canchaId: FK sin indice (Prisma no lo crea automaticamente para relations)
CREATE INDEX IF NOT EXISTS "tarifas_horarias_canchaId_idx" ON "tarifas_horarias"("canchaId");

-- puntos_historial.userId: FK sin indice
CREATE INDEX IF NOT EXISTS "puntos_historial_userId_idx" ON "puntos_historial"("userId");
