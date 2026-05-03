import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { EventsGateway } from '../websockets/events.gateway';
import { PushService } from '../push/push.service';
import { CrearReservaDto } from './reservas.dto';

@Injectable()
export class ReservasService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private eventsGateway: EventsGateway,
    private pushService: PushService,
  ) {}

  // Invalida las claves de disponibilidad afectadas por un cambio de reserva
  private invalidarDisp(cancha_id: number, fecha: Date): void {
    const fechaStr = fecha.toISOString().split('T')[0];
    this.redis.del(`disp:${cancha_id}:${fechaStr}`, `matriz:${fechaStr}`);
  }

  private precioParaSlot(
    horaInicio: number,
    tarifas: { hora_inicio: number; hora_fin: number; precio: any }[],
    precioDiurno: number,
    precioNocturno: number,
    horaCambio: number,
  ): number {
    const tarifa = tarifas.find((t) => horaInicio >= t.hora_inicio && horaInicio < t.hora_fin);
    if (tarifa) return Number(tarifa.precio);
    return horaInicio < horaCambio ? precioDiurno : precioNocturno;
  }

  async crear(dto: CrearReservaDto) {
    const { cancha_id, fecha, slots } = dto;
    const fechaDate = new Date(fecha + 'T00:00:00.000Z');

    if (!slots || slots.length === 0) throw new BadRequestException('Debes seleccionar al menos un horario');

    // Datos estáticos: leídos fuera de la transacción (no cambian con frecuencia)
    const [cancha, cfgDiurno, cfgNocturno, cfgCambio] = await Promise.all([
      this.prisma.cancha.findUnique({
        where: { id: cancha_id },
        include: { tarifas: { where: { activa: true }, orderBy: { hora_inicio: 'asc' } } },
      }),
      this.prisma.configuracion.findUnique({ where: { clave: 'precio_diurno' } }),
      this.prisma.configuracion.findUnique({ where: { clave: 'precio_nocturno' } }),
      this.prisma.configuracion.findUnique({ where: { clave: 'hora_cambio_precio' } }),
    ]);

    if (!cancha) throw new NotFoundException('Cancha no encontrada');
    if (!cancha.activa) throw new BadRequestException('Cancha no disponible');

    const tarifas = (cancha as any).tarifas || [];
    const horaCambio = cfgCambio ? Number(cfgCambio.valor) : 18;
    const precioDiurno = cfgDiurno ? Number(cfgDiurno.valor) : Number(cancha.precio_por_hora);
    const precioNocturno = cfgNocturno ? Number(cfgNocturno.valor) : Number(cancha.precio_por_hora);

    const slotsOrdenados = [...slots].sort((a, b) => a.hora_inicio - b.hora_inicio);

    const slotsConPrecio = slotsOrdenados.map((slot) => {
      const precio = this.precioParaSlot(slot.hora_inicio, tarifas, precioDiurno, precioNocturno, horaCambio);
      return { hora_inicio: slot.hora_inicio, hora_fin: slot.hora_inicio + 1, precio };
    });

    const montoTotal = slotsConPrecio.reduce((sum, s) => sum + s.precio, 0);
    const hora_inicio = slotsOrdenados[0].hora_inicio;
    const hora_fin = slotsOrdenados[slotsOrdenados.length - 1].hora_inicio + 1;
    const estadoInicial = dto.comprobante_url ? 'validando' : 'pendiente_pago';

    // Transacción serializable: verifica conflictos y crea la reserva atómicamente.
    // Previene double-booking ante requests concurrentes para el mismo slot.
    const reserva = await this.prisma.$transaction(async (tx) => {
      const reservasActivas = await tx.reserva.findMany({
        where: { cancha_id, fecha: fechaDate, estado: { in: ['confirmada', 'validando', 'pendiente_pago'] } },
        select: { hora_inicio: true, hora_fin: true, slots: true },
      });

      const horasOcupadas = new Set<number>();
      for (const r of reservasActivas) {
        const rSlots = Array.isArray(r.slots) && (r.slots as any[]).length > 0 ? r.slots as any[] : null;
        const rangos = rSlots ?? [{ hora_inicio: r.hora_inicio, hora_fin: r.hora_fin }];
        for (const s of rangos) {
          for (let h = s.hora_inicio; h < s.hora_fin; h++) horasOcupadas.add(h);
        }
      }
      for (const slot of slotsOrdenados) {
        if (horasOcupadas.has(slot.hora_inicio)) {
          throw new ConflictException(
            `El horario ${slot.hora_inicio}:00 - ${slot.hora_inicio + 1}:00 ya está reservado`,
          );
        }
      }

      return tx.reserva.create({
        data: {
          cancha_id,
          cliente_nombre: dto.cliente_nombre,
          telefono: dto.telefono,
          fecha: fechaDate,
          hora_inicio,
          hora_fin,
          estado: estadoInicial,
          monto: montoTotal,
          slots: slotsConPrecio,
          ...(dto.user_id ? { user_id: dto.user_id } : {}),
          ...(dto.comprobante_url ? { comprobante_url: dto.comprobante_url } : {}),
        },
        include: { cancha: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    this.invalidarDisp(cancha_id, fechaDate);
    this.eventsGateway.emitReservaCreada(reserva);

    const horaLabel = `${hora_inicio}:00 - ${hora_fin}:00`;
    this.pushService.sendToAdmins({
      title: '🏟️ Nueva reserva',
      body: `${dto.cliente_nombre} — ${(reserva as any).cancha?.nombre || ''} — ${horaLabel}`,
      url: '/admin',
    }).catch(() => {});

    return reserva;
  }

  async listarTodas(filtros?: { estado?: string; fecha?: string; soloFuturas?: boolean; soloPassadas?: boolean }) {
    const where: any = {};
    if (filtros?.estado) where.estado = filtros.estado;

    const peruTime   = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const horaActual = peruTime.getUTCHours();
    const hoyPeru    = new Date(Date.UTC(peruTime.getUTCFullYear(), peruTime.getUTCMonth(), peruTime.getUTCDate()));
    const manyanaPeru = new Date(hoyPeru.getTime() + 24 * 60 * 60 * 1000);

    if (filtros?.fecha) {
      const [year, month, day] = filtros.fecha.split('-').map(Number);
      const inicio = new Date(Date.UTC(year, month - 1, day));
      const fin    = new Date(Date.UTC(year, month - 1, day + 1));
      where.fecha = { gte: inicio, lt: fin };
      if (filtros.soloFuturas && inicio.getTime() === hoyPeru.getTime()) {
        where.hora_fin = { gt: horaActual };
      }
    } else if (filtros?.soloFuturas) {
      where.OR = [
        { fecha: { gte: manyanaPeru } },
        { fecha: { gte: hoyPeru, lt: manyanaPeru }, hora_fin: { gt: horaActual } },
      ];
    } else if (filtros?.soloPassadas) {
      where.OR = [
        { fecha: { lt: hoyPeru } },
        { fecha: { gte: hoyPeru, lt: manyanaPeru }, hora_fin: { lte: horaActual } },
      ];
    }

    return this.prisma.reserva.findMany({
      where,
      include: { cancha: true },
      orderBy: [{ fecha: 'desc' }, { hora_inicio: 'asc' }],
    });
  }

  async misReservas(telefono: string) {
    const cleanTelefono = telefono.replace(/\D/g, '').slice(-9);
    // endsWith usa el índice existente en telefono (vs contains que hacía LIKE '%..%')
    return this.prisma.reserva.findMany({
      where: {
        telefono: { endsWith: cleanTelefono },
      },
      include: { cancha: true },
      orderBy: { created_at: 'desc' },
      take: 5,
    });
  }

  async findOne(id: number) {
    const reserva = await this.prisma.reserva.findUnique({
      where: { id },
      include: { cancha: true },
    });
    if (!reserva) throw new NotFoundException('Reserva no encontrada');
    return reserva;
  }

  async marcarEfectivo(id: number) {
    const reserva = await this.findOne(id);
    if (reserva.estado !== 'pendiente_pago') {
      // Ya fue procesada (doble click, etc.) — devolvemos sin error
      return reserva;
    }
    const updated = await this.prisma.reserva.update({
      where: { id },
      data: {
        estado: 'pendiente_efectivo',
        notas: 'Pago en efectivo - pendiente confirmación presencial',
      },
      include: { cancha: true },
    });
    this.invalidarDisp(reserva.cancha_id, reserva.fecha);
    this.eventsGateway.emitReservaActualizada(updated);
    return updated;
  }

  async subirComprobante(id: number, comprobanteUrl: string) {
    const reserva = await this.findOne(id);

    if (!['pendiente_pago', 'pendiente_efectivo'].includes(reserva.estado)) {
      throw new BadRequestException('Esta reserva ya tiene un comprobante o fue procesada');
    }

    const updated = await this.prisma.reserva.update({
      where: { id },
      data: { comprobante_url: comprobanteUrl, estado: 'validando' },
      include: { cancha: true },
    });

    this.invalidarDisp(reserva.cancha_id, reserva.fecha);
    this.eventsGateway.emitReservaActualizada(updated);
    return updated;
  }

  async aprobar(id: number) {
    const reserva = await this.findOne(id);

    if (!['validando', 'pendiente_pago', 'pendiente_efectivo'].includes(reserva.estado)) {
      throw new BadRequestException('Esta reserva no puede ser aprobada');
    }

    // Transacción serializable: verifica conflictos y confirma atómicamente.
    const updated = await this.prisma.$transaction(async (tx) => {
      const reservasConfirmadas = await tx.reserva.findMany({
        where: { cancha_id: reserva.cancha_id, fecha: reserva.fecha, estado: { in: ['confirmada', 'validando'] }, id: { not: id } },
        select: { hora_inicio: true, hora_fin: true, slots: true },
      });
      const horasConfirmadas = new Set<number>();
      for (const r of reservasConfirmadas) {
        const rSlots = Array.isArray(r.slots) && (r.slots as any[]).length > 0 ? r.slots as any[] : null;
        const rangos = rSlots ?? [{ hora_inicio: r.hora_inicio, hora_fin: r.hora_fin }];
        for (const s of rangos) {
          for (let h = s.hora_inicio; h < s.hora_fin; h++) horasConfirmadas.add(h);
        }
      }
      const reservaSlots = Array.isArray(reserva.slots) && (reserva.slots as any[]).length > 0
        ? reserva.slots as any[]
        : [{ hora_inicio: reserva.hora_inicio, hora_fin: reserva.hora_fin }];
      for (const s of reservaSlots) {
        for (let h = s.hora_inicio; h < s.hora_fin; h++) {
          if (horasConfirmadas.has(h)) {
            throw new ConflictException('Hay un conflicto de horario con otra reserva confirmada');
          }
        }
      }

      const result = await tx.reserva.update({
        where: { id },
        data: { estado: 'confirmada' },
        include: { cancha: true },
      });

      if (reserva.user_id) {
        await tx.user.update({
          where: { id: reserva.user_id },
          data: { puntos: { increment: 10 } },
        });
        await tx.puntosHistorial.create({
          data: {
            userId: reserva.user_id,
            puntos: 10,
            motivo: `Reserva confirmada #${id}`,
            reservaId: id,
          },
        });
      }

      return result;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    this.invalidarDisp(reserva.cancha_id, reserva.fecha);
    this.eventsGateway.emitReservaConfirmada(updated);
    return updated;
  }

  async eliminar(id: number) {
    const reserva = await this.findOne(id);
    await this.prisma.reserva.delete({ where: { id } });
    this.invalidarDisp(reserva.cancha_id, reserva.fecha);
    return { ok: true };
  }

  async canjearPuntos(id: number, userId: number) {
    const reserva = await this.findOne(id);
    if (reserva.estado !== 'pendiente_pago') {
      throw new BadRequestException('Solo se puede canjear en reservas pendientes de pago');
    }
    if (reserva.user_id !== userId) {
      throw new BadRequestException('Esta reserva no te pertenece');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.puntos < 100) {
      throw new BadRequestException('Necesitas al menos 100 puntos para canjear');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { puntos: { decrement: 100 } },
    });
    await this.prisma.puntosHistorial.create({
      data: {
        userId,
        puntos: -100,
        motivo: `Canje reserva gratis #${id}`,
        reservaId: id,
      },
    });

    const updated = await this.prisma.reserva.update({
      where: { id },
      data: { monto: 0, notas: 'Pagado con 100 puntos' },
      include: { cancha: true },
    });
    return updated;
  }

  async rechazar(id: number, motivo?: string) {
    const reserva = await this.findOne(id);

    if (!['validando', 'pendiente_pago', 'pendiente_efectivo'].includes(reserva.estado)) {
      throw new BadRequestException('Esta reserva no puede ser rechazada');
    }

    const updated = await this.prisma.reserva.update({
      where: { id },
      data: {
        estado: 'rechazada',
        notas: motivo || 'Rechazada por el administrador',
      },
      include: { cancha: true },
    });

    this.invalidarDisp(reserva.cancha_id, reserva.fecha);
    this.eventsGateway.emitReservaRechazada(updated);
    return updated;
  }
}
