import {
  Controller,
  Get,
  Put,
  Post,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { ConfiguracionService } from './configuracion.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { IsString, IsNotEmpty, MinLength } from 'class-validator';

class UpdateConfigDto {
  @IsString()
  @IsNotEmpty()
  valor: string;
}

class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @MinLength(6)
  newPassword: string;

  @IsString()
  @IsNotEmpty()
  confirmPassword: string;
}

const logoUploadConfig = {
  storage: diskStorage({
    destination: process.env.UPLOAD_PATH || './uploads',
    filename: (req, file, cb) => {
      const ext = extname(file.originalname).toLowerCase();
      cb(null, `logo-${Date.now()}${ext}`);
    },
  }),
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const valid =
      allowed.test(extname(file.originalname).toLowerCase()) &&
      allowed.test(file.mimetype);
    if (valid) {
      cb(null, true);
    } else {
      cb(new BadRequestException('Solo se permiten imágenes (jpg, png, gif, webp)'), false);
    }
  },
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
};

@Controller('config')
export class ConfiguracionController {
  constructor(private configuracionService: ConfiguracionService) {}

  // Público: yape_numero, yape_nombre, negocio_nombre, negocio_logo
  @Get('public')
  getPublic() {
    return this.configuracionService.getPublic();
  }

  // Admin: toda la configuración (excepto password hash)
  @UseGuards(JwtAuthGuard)
  @Get()
  getAll() {
    return this.configuracionService.getAll();
  }

  // Admin: subir logo del negocio
  @UseGuards(JwtAuthGuard)
  @Post('logo')
  @UseInterceptors(FileInterceptor('logo', logoUploadConfig))
  async uploadLogo(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No se recibió ningún archivo');
    const url = `/uploads/${file.filename}`;
    await this.configuracionService.update('negocio_logo', url);
    return { url };
  }

  // Admin: actualizar un valor por clave
  @UseGuards(JwtAuthGuard)
  @Put(':clave')
  update(@Param('clave') clave: string, @Body() body: UpdateConfigDto) {
    return this.configuracionService.update(clave, body.valor);
  }

  // Admin: cambiar contraseña
  @UseGuards(JwtAuthGuard)
  @Post('password')
  changePassword(@Body() body: ChangePasswordDto) {
    return this.configuracionService.changePassword(
      body.currentPassword,
      body.newPassword,
      body.confirmPassword,
    );
  }
}
