import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcryptjs from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  async login(password: string) {
    const config = await this.prisma.configuracion
      .findUnique({ where: { clave: 'admin_password' } })
      .catch(() => null);

    if (config) {
      // Contraseña almacenada como bcrypt hash
      const isValid = await bcryptjs.compare(password, config.valor);
      if (!isValid) throw new UnauthorizedException('Contraseña incorrecta');
    } else {
      // Fallback para instalaciones sin configuración en DB
      const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
      if (password !== adminPassword) throw new UnauthorizedException('Contraseña incorrecta');
    }

    const payload = { role: 'admin', sub: 1 };
    return {
      access_token: this.jwtService.sign(payload),
      role: 'admin',
    };
  }

  validateToken(token: string) {
    try {
      return this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Token inválido');
    }
  }
}
