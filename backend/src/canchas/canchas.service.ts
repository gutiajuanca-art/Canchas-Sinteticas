import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

const CACHE_CANCHAS_ACTIVAS = 'canchas:activas';
const TTL_CANCHAS = 300;   // 5 minutos — cambian raramente
const TTL_DISP = 60;       // 60 s   — invalidado activamente al cambiar reservas
const TTL_MATRIZ = 60;     // 60 s

const keyDisp = (canchaId: number, fecha: string) => `disp:${canchaId}:${fecha}`;
const keyMatriz = (fecha: string) => `matriz:${fecha}`;

@Injectable()
export class CanchasService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async findAll() {
    return this.redis.cached(CACHE_CANCHAS_ACTIVAS, TTL_CANCHAS, () =>
      this.prisma.cancha.findMany({
        where: { activa: true },
        orderBy: { id: 'asc' },
      }),
    );
  }

  async findAllAdmin() {
    return this.prisma.cancha.findMany({
      orderBy: { id: 'asc' },
      include: { tarifas: { where: { activa: true }, orderBy: { hora_inicio: 'asc' } } },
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
    hora_inicio?: number;
    hora_fin?: number;
  }) {
    const result = await this.prisma.cancha.create({ data: data as any });
    await this.redis.del(CACHE_CANCHAS_ACTIVAS);
    return result;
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
      hora_inicio?: number;
      hora_fin?: number;
    },
  ) {
    await this.findOne(id);
    const result = await this.prisma.cancha.update({ where: { id }, data: data as any });
    await this.redis.del(CACHE_CANCHAS_ACTIVAS);
    return result;
  }

  async toggleActiva(id: number) {
    const cancha = await this.findOne(id);
    const result = await this.prisma.cancha.update({
      where: { id },
      data: { activa: !cancha.activa },
    });
    await this.redis.del(CACHE_CANCHAS_ACTIVAS);
    return result;
  }

  // ─── Precio de un slot según tarifas ─────────────────────────────────────
  private precioParaHora(
    hora: number,
    tarifas: { hora_inicio: number; hora_fin: number; precio: any; label: string | null }[],
    precioBase: any,
  ): { precio: number; label: string | null } {
    const tarifa = tarifas.find((t) => hora >= t.hora_inicio && hora < t.hora_fin);
    if (tarifa) {
      return { precio: Number(tarifa.precio), label: tarifa.label || null };
    }
    return { precio: Number(precioBase), label: null };
  }

  async getDisponibilidad(canchaId: number, fecha: string) {
    // Para "hoy" no cacheamos la respuesta completa porque depende de la hora actual.
    // Para fechas futuras sí cacheamos: no cambian hasta que haya una nueva reserva.
    const peruTime = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const hoyPeruStr = [
      peruTime.getUTCFullYear(),
      String(peruTime.getUTCMonth() + 1).padStart(2, '0'),
      String(peruTime.getUTCDate()).padStart(2, '0'),
    ].join('-');
    const isToday = fecha === hoyPeruStr;

    const computar = async () => {
      const cancha = await this.prisma.cancha.findUnique({
        where: { id: canchaId },
        include: { tarifas: { where: { activa: true }, orderBy: { hora_inicio: 'asc' } } },
      });
      if (!cancha) throw new NotFoundException('Cancha no encontrada');

      const horaInicio = (cancha as any).hora_inicio ?? 6;
      const horaFin    = (cancha as any).hora_fin    ?? 23;
      const todosLosSlots = Array.from({ length: horaFin - horaInicio }, (_, i) => i + horaInicio);

      const fechaDate = new Date(fecha + 'T00:00:00.000Z');
      const reservasOcupadas = await this.prisma.reserva.findMany({
        where: {
          cancha_id: canchaId,
          fecha: fechaDate,
          estado: { in: ['confirmada', 'validando', 'pendiente_pago'] },
        },
        select: { hora_inicio: true, hora_fin: true, slots: true },
      });

      const horasOcupadas = new Set<number>();
      for (const r of reservasOcupadas) {
        const rSlots = Array.isArray(r.slots) && (r.slots as any[]).length > 0 ? r.slots as any[] : null;
        const rangos = rSlots ?? [{ hora_inicio: r.hora_inicio, hora_fin: r.hora_fin }];
        for (const s of rangos) {
          for (let h = s.hora_inicio; h < s.hora_fin; h++) horasOcupadas.add(h);
        }
      }

      const tarifas = (cancha as any).tarifas || [];
      const slots = todosLosSlots.map((hora) => {
        const { precio, label } = this.precioParaHora(hora, tarifas, cancha.precio_por_hora);
        return {
          hora_inicio: hora,
          hora_fin: hora + 1,
          disponible: !horasOcupadas.has(hora),
          label: `${hora}:00 - ${hora + 1}:00`,
          precio,
          tarifa_label: label,
        };
      });

      if (isToday) {
        const minutosAnticipacion = await this.redis.cached(
          'config:minutos_anticipacion',
          300,
          async () => {
            const cfg = await this.prisma.configuracion.findUnique({ where: { clave: 'minutos_anticipacion' } });
            return cfg ? parseInt(cfg.valor, 10) : 30;
          },
        );
        const minutosActuales = peruTime.getUTCHours() * 60 + peruTime.getUTCMinutes();
        const umbral = minutosActuales - minutosAnticipacion;
        return { cancha, fecha, slots: slots.filter((s) => s.hora_inicio * 60 >= umbral) };
      }

      return { cancha, fecha, slots };
    };

    // Fechas futuras: cachear; "hoy": siempre calcular (cambia minuto a minuto)
    if (isToday) return computar();
    return this.redis.cached(keyDisp(canchaId, fecha), TTL_DISP, computar);
  }

  async getMatrizDisponibilidad(fecha: string) {
    return this.redis.cached(keyMatriz(fecha), TTL_MATRIZ, () => this._computarMatriz(fecha));
  }

  private async _computarMatriz(fecha: string) {
    const canchas = await this.prisma.cancha.findMany({
      where: { activa: true },
      orderBy: { id: 'asc' },
      include: { tarifas: { where: { activa: true }, orderBy: { hora_inicio: 'asc' } } },
    });

    // Rango global para la matriz: mínimo y máximo entre todas las canchas
    const globalInicio = Math.min(...canchas.map((c) => (c as any).hora_inicio ?? 6));
    const globalFin    = Math.max(...canchas.map((c) => (c as any).hora_fin    ?? 23));
    const todosLosSlots = Array.from({ length: globalFin - globalInicio }, (_, i) => i + globalInicio);

    const fechaDate = new Date(fecha + 'T00:00:00.000Z');
    const reservas = await this.prisma.reserva.findMany({
      where: {
        cancha_id: { in: canchas.map((c) => c.id) },
        fecha: fechaDate,
        estado: { in: ['confirmada', 'validando', 'pendiente_pago', 'pendiente_efectivo'] },
      },
      select: { cancha_id: true, hora_inicio: true, hora_fin: true, estado: true, slots: true },
    });

    const reservaMap = new Map<number, Map<number, string>>();
    for (const r of reservas) {
      if (!reservaMap.has(r.cancha_id)) reservaMap.set(r.cancha_id, new Map());
      const rSlots = Array.isArray(r.slots) && (r.slots as any[]).length > 0 ? r.slots as any[] : null;
      const rangos = rSlots ?? [{ hora_inicio: r.hora_inicio, hora_fin: r.hora_fin }];
      for (const s of rangos) {
        for (let h = s.hora_inicio; h < s.hora_fin; h++) {
          reservaMap.get(r.cancha_id)!.set(h, r.estado);
        }
      }
    }

    let totalLibres = 0;
    let totalOcupadas = 0;

    const canchasConSlots = canchas.map((cancha) => {
      const horaInicio = (cancha as any).hora_inicio ?? 6;
      const horaFin    = (cancha as any).hora_fin    ?? 23;
      const horaMap = reservaMap.get(cancha.id) || new Map();

      const slots = todosLosSlots.map((hora) => {
        const fueraDeRango = hora < horaInicio || hora >= horaFin;
        if (fueraDeRango) {
          return { hora_inicio: hora, hora_fin: hora + 1, disponible: false, estado: 'fuera_rango' };
        }
        const estado = horaMap.get(hora) || null;
        return { hora_inicio: hora, hora_fin: hora + 1, disponible: estado === null, estado };
      });

      const libres   = slots.filter((s) => s.disponible).length;
      const ocupadas = slots.filter((s) => !s.disponible && s.estado !== 'fuera_rango').length;
      totalLibres   += libres;
      totalOcupadas += ocupadas;
      return { id: cancha.id, nombre: cancha.nombre, hora_inicio: horaInicio, hora_fin: horaFin, slots, libres, ocupadas };
    });

    return { fecha, canchas: canchasConSlots, total_libres: totalLibres, total_ocupadas: totalOcupadas };
  }

  async subirFoto(id: number, fotoUrl: string) {
    await this.findOne(id);
    return this.prisma.cancha.update({ where: { id }, data: { foto_url: fotoUrl } });
  }

  async agregarFoto(id: number, fotoUrl: string) {
    const cancha = await this.findOne(id);
    const fotosActuales: string[] = (cancha as any).fotos || [];
    if (fotosActuales.length >= 3) throw new BadRequestException('Máximo 3 fotos por cancha');
    return this.prisma.cancha.update({
      where: { id },
      data: { fotos: [...fotosActuales, fotoUrl] },
    });
  }

  async eliminarFoto(id: number, index: number) {
    const cancha = await this.findOne(id);
    const fotos: string[] = [...((cancha as any).fotos || [])];
    if (index < 0 || index >= fotos.length) throw new BadRequestException('Índice de foto inválido');
    fotos.splice(index, 1);
    return this.prisma.cancha.update({ where: { id }, data: { fotos } });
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

  // ─── CRUD Tarifas ─────────────────────────────────────────────────────────
  async listarTarifas(canchaId: number) {
    await this.findOne(canchaId);
    return this.prisma.tarifaHoraria.findMany({
      where: { canchaId },
      orderBy: { hora_inicio: 'asc' },
    });
  }

  async crearTarifa(canchaId: number, data: {
    hora_inicio: number;
    hora_fin: number;
    precio: number;
    label?: string;
  }) {
    await this.findOne(canchaId);
    if (data.hora_inicio >= data.hora_fin) {
      throw new BadRequestException('hora_inicio debe ser menor que hora_fin');
    }
    return this.prisma.tarifaHoraria.create({
      data: { canchaId, ...data },
    });
  }

  async actualizarTarifa(canchaId: number, tarifaId: number, data: {
    hora_inicio?: number;
    hora_fin?: number;
    precio?: number;
    label?: string;
    activa?: boolean;
  }) {
    const tarifa = await this.prisma.tarifaHoraria.findFirst({ where: { id: tarifaId, canchaId } });
    if (!tarifa) throw new NotFoundException('Tarifa no encontrada');
    if (data.hora_inicio !== undefined && data.hora_fin !== undefined && data.hora_inicio >= data.hora_fin) {
      throw new BadRequestException('hora_inicio debe ser menor que hora_fin');
    }
    return this.prisma.tarifaHoraria.update({ where: { id: tarifaId }, data });
  }

  async eliminarTarifa(canchaId: number, tarifaId: number) {
    const tarifa = await this.prisma.tarifaHoraria.findFirst({ where: { id: tarifaId, canchaId } });
    if (!tarifa) throw new NotFoundException('Tarifa no encontrada');
    await this.prisma.tarifaHoraria.delete({ where: { id: tarifaId } });
    return { ok: true };
  }
}
