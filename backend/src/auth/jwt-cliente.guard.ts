import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtClienteGuard extends AuthGuard('jwt') {
  handleRequest(err: any, user: any) {
    if (err || !user) throw err || new UnauthorizedException('No autenticado');
    if (user.role !== 'cliente') throw new UnauthorizedException('Acceso solo para clientes');
    return user;
  }
}
