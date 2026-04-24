import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CanchasService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.cancha.findMany({
      where: { activa: true },
      orderBy: { id: 'asc' },
    });
  }

  async findAllAdmin() {
    return this.prisma.cancha.findMany({
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const cancha = await this.prisma.cancha.findUnique({ where: { id } });
    if (!cancha) throw new NotFoundException('Cancha no encontrada');
    return cancha;
  }

  async crear(data: {
    nombre: string;
    descripcion?: string;
    capacidad?: string;
    deportes?: string;
    dimensiones?: string;
    precio_por_hora: number;
    yape_numero?: string;
    foto_url?: string;
  }) {
    return this.prisma.cancha.create({ data: data as any });
  }

  async actualizar(
    id: number,
    data: {
      nombre?: string;
      descripcion?: string;
      capacidad?: string;
      deportes?: string;
      dimensiones?: string;
      precio_por_hora?: number;
      yape_numero?: string;
      foto_url?: string;
    },
  ) {
    await this.findOne(id);
    return this.prisma.cancha.update({ where: { id }, data: data as any });
  }

  async toggleActiva(id: number) {
    const cancha = await this.findOne(id);
    return this.prisma.cancha.update({
      where: { id },
      data: { activa: !cancha.activa },
    });
  }

  async getDisponibilidad(canchaId: number, fecha: string) {
    const cancha = await this.findOne(canchaId);
    const todosLosSlots = Array.from({ length: 17 }, (_, i) => i + 6);
    const fechaDate = new Date(fecha + 'T00:00:00.000Z');

    const reservasOcupadas = await this.prisma.reserva.findMany({
      where: {
        cancha_id: canchaId,
        fecha: fechaDate,
        estado: { in: ['confirmada', 'validando'] },
      },
      select: { hora_inicio: true, hora_fin: true },
    });

    const horasOcupadas = new Set<number>();
    for (const r of reservasOcupadas) {
      for (let h = r.hora_inicio; h < r.hora_fin; h++) {
        horasOcupadas.add(h);
      }
    }

    const slots = todosLosSlots.map((hora) => ({
      hora_inicio: hora,
      hora_fin: hora + 1,
      disponible: !horasOcupadas.has(hora),
      label: `${hora}:00 - ${hora + 1}:00`,
    }));

    return { cancha, fecha, slots };
  }

  async getMatrizDisponibilidad(fecha: string) {
    const canchas = await this.prisma.cancha.findMany({
      where: { activa: true },
      orderBy: { id: 'asc' },
    });
    const fechaDate = new Date(fecha + 'T00:00:00.000Z');
    const todosLosSlots = Array.from({ length: 17 }, (_, i) => i + 6);

    const reservas = await this.prisma.reserva.findMany({
      where: {
        cancha_id: { in: canchas.map((c) => c.id) },
        fecha: fechaDate,
        estado: { in: ['confirmada', 'validando', 'pendiente_pago'] },
      },
      select: { cancha_id: true, hora_inicio: true, hora_fin: true, estado: true },
    });

    // mapa: canchaId → hora → estado
    const reservaMap = new Map<number, Map<number, string>>();
    for (const r of reservas) {
      if (!reservaMap.has(r.cancha_id)) reservaMap.set(r.cancha_id, new Map());
      for (let h = r.hora_inicio; h < r.hora_fin; h++) {
        reservaMap.get(r.cancha_id)!.set(h, r.estado);
      }
    }

    let totalLibres = 0;
    let totalOcupadas = 0;

    const canchasConSlots = canchas.map((cancha) => {
      const horaMap = reservaMap.get(cancha.id) || new Map();
      const slots = todosLosSlots.map((hora) => {
        const estado = horaMap.get(hora) || null;
        return { hora_inicio: hora, hora_fin: hora + 1, disponible: estado === null, estado };
      });
      const libres   = slots.filter((s) => s.disponible).length;
      const ocupadas = slots.length - libres;
      totalLibres   += libres;
      totalOcupadas += ocupadas;
      return { id: cancha.id, nombre: cancha.nombre, slots, libres, ocupadas };
    });

    return { fecha, canchas: canchasConSlots, total_libres: totalLibres, total_ocupadas: totalOcupadas };
  }

  async subirFoto(id: number, fotoUrl: string) {
    await this.findOne(id);
    return this.prisma.cancha.update({
      where: { id },
      data: { foto_url: fotoUrl },
    });
  }

  async agregarFoto(id: number, fotoUrl: string) {
    const cancha = await this.findOne(id);
    const fotosActuales: string[] = (cancha as any).fotos || [];
    if (fotosActuales.length >= 3) {
      throw new Error('Máximo 3 fotos por cancha');
    }
    return this.prisma.cancha.update({
      where: { id },
      data: { fotos: [...fotosActuales, fotoUrl] },
    });
  }

  async eliminarFoto(id: number, index: number) {
    const cancha = await this.findOne(id);
    const fotos: string[] = [...((cancha as any).fotos || [])];
    if (index < 0 || index >= fotos.length) {
      throw new Error('Índice de foto inválido');
    }
    fotos.splice(index, 1);
    return this.prisma.cancha.update({
      where: { id },
      data: { fotos },
    });
  }

  async bloquearManual(canchaId: number, fecha: string, horaInicio: number, adminId: number) {
    await this.findOne(canchaId);
    const fechaDate = new Date(fecha + 'T00:00:00.000Z');

    return this.prisma.reserva.create({
      data: {
        cancha_id: canchaId,
        cliente_nombre: 'BLOQUEADO (Admin)',
        telefono: '000000000',
        fecha: fechaDate,
        hora_inicio: horaInicio,
        hora_fin: horaInicio + 1,
        estado: 'confirmada',
        monto: 0,
        notas: 'Bloqueado manualmente por el administrador',
      },
    });
  }
}
