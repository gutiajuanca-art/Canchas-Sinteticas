import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtClienteGuard } from './jwt-cliente.guard';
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
}
