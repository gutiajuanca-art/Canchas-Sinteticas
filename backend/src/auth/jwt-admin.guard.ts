import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

@Injectable()
export class JwtAdminGuard extends JwtAuthGuard {
  handleRequest(err: any, user: any) {
    if (err || !user || user.role !== 'admin') {
      throw new UnauthorizedException('Se requiere rol de administrador');
    }
    return user;
  }
}
