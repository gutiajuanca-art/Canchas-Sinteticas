import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../websockets/events.gateway';
import { CrearReservaDto } from './reservas.dto';

@Injectable()
export class ReservasService {
  constructor(
    private prisma: PrismaService,
    private eventsGateway: EventsGateway,
  ) {}

  private async getPrecioHora(horaInicio: number, precioBase: number): Promise<number> {
    const [cfgDiurno, cfgNocturno, cfgCambio] = await Promise.all([
      this.prisma.configuracion.findUnique({ where: { clave: 'precio_diurno' } }),
      this.prisma.configuracion.findUnique({ where: { clave: 'precio_nocturno' } }),
      this.prisma.configuracion.findUnique({ where: { clave: 'hora_cambio_precio' } }),
    ]);
    const horaCambio = cfgCambio ? Number(cfgCambio.valor) : 18;
    if (horaInicio < horaCambio) {
      return cfgDiurno ? Number(cfgDiurno.valor) : precioBase;
    }
    return cfgNocturno ? Number(cfgNocturno.valor) : precioBase;
  }

  async crear(dto: CrearReservaDto) {
    const { cancha_id, fecha, hora_inicio } = dto;
    const hora_fin = hora_inicio + 1;
    const fechaDate = new Date(fecha + 'T00:00:00.000Z');

    const cancha = await this.prisma.cancha.findUnique({ where: { id: cancha_id } });
    if (!cancha) throw new NotFoundException('Cancha no encontrada');
    if (!cancha.activa) throw new BadRequestException('Cancha no disponible');

    // Anti-doble-reserva
    const conflicto = await this.prisma.reserva.findFirst({
      where: {
        cancha_id,
        fecha: fechaDate,
        estado: { in: ['confirmada', 'validando'] },
        AND: [
          { hora_inicio: { lt: hora_fin } },
          { hora_fin: { gt: hora_inicio } },
        ],
      },
    });

    if (conflicto) {
      throw new ConflictException(
        `El horario ${hora_inicio}:00 - ${hora_fin}:00 ya está reservado`,
      );
    }

    const reserva = await this.prisma.reserva.create({
      data: {
        cancha_id,
        cliente_nombre: dto.cliente_nombre,
        telefono: dto.telefono,
        fecha: fechaDate,
        hora_inicio,
        hora_fin,
        estado: 'pendiente_pago',
        monto: await this.getPrecioHora(hora_inicio, Number(cancha.precio_por_hora)),
        ...(dto.user_id ? { user_id: dto.user_id } : {}),
      },
      include: { cancha: true },
    });

    this.eventsGateway.emitReservaCreada(reserva);
    return reserva;
  }

  async listarTodas(filtros?: { estado?: string; fecha?: string }) {
    const where: any = {};
    if (filtros?.estado) where.estado = filtros.estado;
    if (filtros?.fecha) {
      const [year, month, day] = filtros.fecha.split('-').map(Number);
      const inicio = new Date(Date.UTC(year, month - 1, day));
      const fin    = new Date(Date.UTC(year, month - 1, day + 1));
      where.fecha = { gte: inicio, lt: fin };
    }

    return this.prisma.reserva.findMany({
      where,
      include: { cancha: true },
      orderBy: [{ fecha: 'desc' }, { hora_inicio: 'asc' }],
    });
  }

  async misReservas(telefono: string) {
    const cleanTelefono = telefono.replace(/\D/g, '').slice(-9);
    return this.prisma.reserva.findMany({
      where: {
        telefono: { contains: cleanTelefono },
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
        estado: 'validando',
        notas: 'Pago en efectivo - pendiente confirmación presencial',
      },
      include: { cancha: true },
    });
    this.eventsGateway.emitReservaActualizada(updated);
    return updated;
  }

  async subirComprobante(id: number, comprobanteUrl: string) {
    const reserva = await this.findOne(id);

    if (reserva.estado !== 'pendiente_pago') {
      throw new BadRequestException('Esta reserva ya tiene un comprobante o fue procesada');
    }

    const updated = await this.prisma.reserva.update({
      where: { id },
      data: { comprobante_url: comprobanteUrl, estado: 'validando' },
      include: { cancha: true },
    });

    this.eventsGateway.emitReservaActualizada(updated);
    return updated;
  }

  async aprobar(id: number) {
    const reserva = await this.findOne(id);

    if (!['validando', 'pendiente_pago'].includes(reserva.estado)) {
      throw new BadRequestException('Esta reserva no puede ser aprobada');
    }

    const conflicto = await this.prisma.reserva.findFirst({
      where: {
        cancha_id: reserva.cancha_id,
        fecha: reserva.fecha,
        estado: 'confirmada',
        id: { not: id },
        AND: [
          { hora_inicio: { lt: reserva.hora_fin } },
          { hora_fin: { gt: reserva.hora_inicio } },
        ],
      },
    });

    if (conflicto) {
      throw new ConflictException('Hay un conflicto de horario con otra reserva confirmada');
    }

    const updated = await this.prisma.reserva.update({
      where: { id },
      data: { estado: 'confirmada' },
      include: { cancha: true },
    });

    // Acumular puntos si la reserva tiene usuario asociado
    if (reserva.user_id) {
      await this.prisma.user.update({
        where: { id: reserva.user_id },
        data: { puntos: { increment: 10 } },
      });
      await this.prisma.puntosHistorial.create({
        data: {
          userId: reserva.user_id,
          puntos: 10,
          motivo: `Reserva confirmada #${id}`,
          reservaId: id,
        },
      });
    }

    this.eventsGateway.emitReservaConfirmada(updated);
    return updated;
  }

  async eliminar(id: number) {
    const reserva = await this.findOne(id);
    if (reserva.estado !== 'rechazada') {
      throw new BadRequestException('Solo se pueden eliminar reservas rechazadas');
    }
    await this.prisma.reserva.delete({ where: { id } });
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

    if (!['validando', 'pendiente_pago'].includes(reserva.estado)) {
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

    this.eventsGateway.emitReservaRechazada(updated);
    return updated;
  }
}
