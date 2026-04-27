import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcryptjs from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  // ─── Admin login ────────────────────────────────────────────────────────────
  async login(password: string) {
    const config = await this.prisma.configuracion
      .findUnique({ where: { clave: 'admin_password' } })
      .catch(() => null);

    if (config) {
      const isValid = await bcryptjs.compare(password, config.valor);
      if (!isValid) throw new UnauthorizedException('Contraseña incorrecta');
    } else {
      const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
      if (password !== adminPassword) throw new UnauthorizedException('Contraseña incorrecta');
    }

    const payload = { role: 'admin', sub: 1 };
    return { access_token: this.jwtService.sign(payload), role: 'admin' };
  }

  // ─── Registro de cliente ────────────────────────────────────────────────────
  async register(nombre: string, celular: string, dni: string) {
    const existe = await this.prisma.user.findUnique({ where: { celular } });
    if (existe) throw new ConflictException('Este número de celular ya está registrado');

    const password = await bcryptjs.hash(dni, 10);
    const user = await this.prisma.user.create({
      data: { nombre, celular, dni, password, password_texto: dni },
    });

    const payload = { role: 'cliente', sub: user.id };
    return {
      access_token: this.jwtService.sign(payload),
      role: 'cliente',
      user: { id: user.id, nombre: user.nombre, celular: user.celular, puntos: user.puntos },
    };
  }

  // ─── Login de cliente ───────────────────────────────────────────────────────
  async loginCliente(celular: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { celular } });
    if (!user) throw new UnauthorizedException('Celular o contraseña incorrectos');

    const isValid = await bcryptjs.compare(password, user.password);
    if (!isValid) throw new UnauthorizedException('Celular o contraseña incorrectos');

    const role = user.isAdmin ? 'admin' : 'cliente';
    const payload = { role, sub: user.id };
    return {
      access_token: this.jwtService.sign(payload),
      role,
      user: { id: user.id, nombre: user.nombre, celular: user.celular, puntos: user.puntos },
    };
  }

  // ─── Perfil del cliente ─────────────────────────────────────────────────────
  async getMe(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, nombre: true, celular: true, dni: true, puntos: true, createdAt: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  // ─── Actualizar perfil ──────────────────────────────────────────────────────
  async updateMe(userId: number, nombre?: string, celular?: string) {
    if (celular) {
      const existe = await this.prisma.user.findFirst({
        where: { celular, id: { not: userId } },
      });
      if (existe) throw new ConflictException('Este número ya está en uso');
    }
    const data: any = {};
    if (nombre) data.nombre = nombre;
    if (celular) data.celular = celular;

    if (!Object.keys(data).length) throw new BadRequestException('Sin datos que actualizar');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data,
      select: { id: true, nombre: true, celular: true, puntos: true },
    });
    return updated;
  }

  // ─── Admin: gestión de usuarios ────────────────────────────────────────────
  async listarUsuarios() {
    return this.prisma.user.findMany({
      select: { id: true, nombre: true, celular: true, puntos: true, isAdmin: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async toggleAdmin(userId: number, requesterId: number) {
    if (userId === requesterId) {
      throw new BadRequestException('No puedes cambiar tu propio rol de administrador');
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return this.prisma.user.update({
      where: { id: userId },
      data: { isAdmin: !user.isAdmin },
      select: { id: true, nombre: true, isAdmin: true },
    });
  }

  async getUsuario(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, nombre: true, celular: true, dni: true, puntos: true, createdAt: true,
        reservas: { include: { cancha: true }, orderBy: { created_at: 'desc' }, take: 10 },
      },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  async getUsuarioPassword(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { password_texto: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return { password_texto: user.password_texto };
  }

  async editarUsuario(id: number, nombre?: string, celular?: string) {
    const data: any = {};
    if (nombre) data.nombre = nombre;
    if (celular) {
      const existe = await this.prisma.user.findFirst({ where: { celular, id: { not: id } } });
      if (existe) throw new ConflictException('Este celular ya está en uso');
      data.celular = celular;
    }
    if (!Object.keys(data).length) throw new BadRequestException('Sin datos que actualizar');
    return this.prisma.user.update({ where: { id }, data, select: { id: true, nombre: true, celular: true, puntos: true } });
  }

  async eliminarUsuario(id: number) {
    await this.prisma.puntosHistorial.deleteMany({ where: { userId: id } });
    await this.prisma.reserva.updateMany({ where: { user_id: id }, data: { user_id: null } });
    await this.prisma.user.delete({ where: { id } });
    return { ok: true };
  }

  async getMisPuntos(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { puntos: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const historial = await this.prisma.puntosHistorial.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return { puntos: user.puntos, historial };
  }

  validateToken(token: string) {
    try {
      return this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Token inválido');
    }
  }
}
