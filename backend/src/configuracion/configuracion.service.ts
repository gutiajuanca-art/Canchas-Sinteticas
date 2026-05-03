import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import * as bcryptjs from 'bcryptjs';

const PUBLIC_KEYS = [
  'yape_numero', 'yape_nombre', 'negocio_nombre', 'negocio_logo',
  'negocio_telefono', 'negocio_ubicacion', 'tema_activo',
  'precio_diurno', 'precio_nocturno', 'hora_cambio_precio',
];

const CACHE_CONFIG_PUBLIC = 'config:public';
const CACHE_CONFIG_ANTICIPACION = 'config:minutos_anticipacion';
const TTL_CONFIG = 300; // 5 minutos

@Injectable()
export class ConfiguracionService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async getPublic(): Promise<{ clave: string; valor: string }[]> {
    return this.redis.cached(CACHE_CONFIG_PUBLIC, TTL_CONFIG, () =>
      this.prisma.configuracion.findMany({
        where: { clave: { in: PUBLIC_KEYS } },
        select: { clave: true, valor: true },
      }),
    );
  }

  async getAll(): Promise<{ clave: string; valor: string; descripcion: string | null }[]> {
    const entries = await this.prisma.configuracion.findMany({
      where: { clave: { not: 'admin_password' } },
      orderBy: { clave: 'asc' },
      select: { clave: true, valor: true, descripcion: true },
    });
    return entries;
  }

  async update(clave: string, valor: string) {
    if (clave === 'admin_password') {
      throw new BadRequestException('Usa el endpoint /config/password para cambiar la contraseña');
    }
    const result = await this.prisma.configuracion.upsert({
      where: { clave },
      update: { valor },
      create: { clave, valor },
      select: { clave: true, valor: true, descripcion: true },
    });
    // Invalida caché de config pública y la anticipación si aplica
    await this.redis.del(CACHE_CONFIG_PUBLIC);
    if (clave === 'minutos_anticipacion') await this.redis.del(CACHE_CONFIG_ANTICIPACION);
    return result;
  }

  async changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
    if (newPassword !== confirmPassword) {
      throw new BadRequestException('Las contraseñas nuevas no coinciden');
    }
    if (newPassword.length < 6) {
      throw new BadRequestException('La contraseña debe tener al menos 6 caracteres');
    }

    // Verificar contraseña actual
    const config = await this.prisma.configuracion.findUnique({
      where: { clave: 'admin_password' },
    });

    if (config) {
      const isValid = await bcryptjs.compare(currentPassword, config.valor);
      if (!isValid) throw new UnauthorizedException('Contraseña actual incorrecta');
    } else {
      // Fallback a env var (instalación antigua)
      const envPass = process.env.ADMIN_PASSWORD || 'admin123';
      if (currentPassword !== envPass) throw new UnauthorizedException('Contraseña actual incorrecta');
    }

    const hashed = await bcryptjs.hash(newPassword, 10);
    await this.prisma.configuracion.upsert({
      where: { clave: 'admin_password' },
      update: { valor: hashed },
      create: {
        clave: 'admin_password',
        valor: hashed,
        descripcion: 'Contraseña del administrador (bcrypt hash)',
      },
    });

    return { message: 'Contraseña actualizada correctamente' };
  }
}
