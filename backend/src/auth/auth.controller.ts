import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  ParseIntPipe,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtClienteGuard } from './jwt-cliente.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtAdminGuard } from './jwt-admin.guard';
import {
  IsString,
  IsNotEmpty,
  MinLength,
  Matches,
  IsOptional,
} from 'class-validator';

class LoginDto {
  @IsString()
  password: string;
}

class RegisterDto {
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @IsString()
  @Matches(/^\d{9,}$/, { message: 'Ingresa un celular válido (9 dígitos)' })
  celular: string;

  @IsString()
  @MinLength(8, { message: 'DNI debe tener al menos 8 caracteres' })
  dni: string;
}

class LoginClienteDto {
  @IsString()
  celular: string;

  @IsString()
  password: string;
}

class UpdateMeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  nombre?: string;

  @IsOptional()
  @IsString()
  celular?: string;
}

class EditarUsuarioDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  nombre?: string;

  @IsOptional()
  @IsString()
  celular?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  login(@Body() body: LoginDto) {
    return this.authService.login(body.password);
  }

  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.authService.register(body.nombre, body.celular, body.dni);
  }

  @Post('login-cliente')
  loginCliente(@Body() body: LoginClienteDto) {
    return this.authService.loginCliente(body.celular, body.password);
  }

  @UseGuards(JwtClienteGuard)
  @Get('me')
  getMe(@Request() req: any) {
    return this.authService.getMe(req.user.userId);
  }

  @UseGuards(JwtClienteGuard)
  @Patch('me')
  updateMe(@Request() req: any, @Body() body: UpdateMeDto) {
    return this.authService.updateMe(req.user.userId, body.nombre, body.celular);
  }

  @UseGuards(JwtClienteGuard)
  @Get('me/puntos')
  getMisPuntos(@Request() req: any) {
    return this.authService.getMisPuntos(req.user.userId);
  }

  // ─── Admin: usuarios ─────────────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('usuarios')
  listarUsuarios() {
    return this.authService.listarUsuarios();
  }

  @UseGuards(JwtAuthGuard)
  @Get('usuarios/:id')
  getUsuario(@Param('id', ParseIntPipe) id: number) {
    return this.authService.getUsuario(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('usuarios/:id/password')
  getUsuarioPassword(@Param('id', ParseIntPipe) id: number) {
    return this.authService.getUsuarioPassword(id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('usuarios/:id')
  editarUsuario(@Param('id', ParseIntPipe) id: number, @Body() body: EditarUsuarioDto) {
    return this.authService.editarUsuario(id, body.nombre, body.celular);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('usuarios/:id')
  eliminarUsuario(@Param('id', ParseIntPipe) id: number) {
    return this.authService.eliminarUsuario(id);
  }

  @UseGuards(JwtAdminGuard)
  @Patch('usuarios/:id/toggle-admin')
  toggleAdmin(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.authService.toggleAdmin(id, req.user.userId);
  }
}
