import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { CanchasService } from './canchas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsNotEmpty,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

class CrearCanchaDto {
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  tipo_cesped?: string;

  @IsOptional()
  @IsString()
  capacidad?: string;

  @IsOptional()
  @IsString()
  deportes?: string;

  @IsOptional()
  @IsString()
  dimensiones?: string;

  @Type(() => Number)
  @IsNumber()
  precio_por_hora: number;

  @IsOptional()
  @IsString()
  yape_numero?: string;

  @IsOptional()
  @IsString()
  foto_url?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0) @Max(23)
  hora_inicio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1) @Max(24)
  hora_fin?: number;
}

class ActualizarCanchaDto {
  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsString()
  tipo_cesped?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  capacidad?: string;

  @IsOptional()
  @IsString()
  deportes?: string;

  @IsOptional()
  @IsString()
  dimensiones?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  precio_por_hora?: number;

  @IsOptional()
  @IsString()
  yape_numero?: string;

  @IsOptional()
  @IsString()
  foto_url?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0) @Max(23)
  hora_inicio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1) @Max(24)
  hora_fin?: number;
}

class BloquearDto {
  @IsNumber()
  hora_inicio: number;

  @IsString()
  fecha: string;
}

class CrearTarifaDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0) @Max(23)
  hora_inicio: number;

  @Type(() => Number)
  @IsNumber()
  @Min(1) @Max(24)
  hora_fin: number;

  @Type(() => Number)
  @IsNumber()
  precio: number;

  @IsOptional()
  @IsString()
  label?: string;
}

class ActualizarTarifaDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0) @Max(23)
  hora_inicio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1) @Max(24)
  hora_fin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  precio?: number;

  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsBoolean()
  activa?: boolean;
}

@Controller('canchas')
export class CanchasController {
  constructor(private canchasService: CanchasService) {}

  // ─── Admin: listar todas (incluyendo inactivas) ─────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('admin')
  findAllAdmin() {
    return this.canchasService.findAllAdmin();
  }

  // ─── Admin: matriz de disponibilidad ────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('matriz')
  getMatrizDisponibilidad(@Query('fecha') fecha: string) {
    if (!fecha) throw new BadRequestException('Parámetro fecha requerido');
    return this.canchasService.getMatrizDisponibilidad(fecha);
  }

  // ─── Público: solo activas ───────────────────────────────────────────────
  @Get()
  findAll() {
    return this.canchasService.findAll();
  }

  // ─── Público: detalle ────────────────────────────────────────────────────
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.canchasService.findOne(id);
  }

  // ─── Público: disponibilidad ─────────────────────────────────────────────
  @Get(':id/disponibilidad')
  getDisponibilidad(
    @Param('id', ParseIntPipe) id: number,
    @Query('fecha') fecha: string,
  ) {
    return this.canchasService.getDisponibilidad(id, fecha);
  }

  // ─── Admin: crear cancha ─────────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post()
  crear(@Body() body: CrearCanchaDto) {
    return this.canchasService.crear(body);
  }

  // ─── Admin: actualizar cancha ────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Put(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ActualizarCanchaDto,
  ) {
    return this.canchasService.actualizar(id, body);
  }

  // ─── Admin: activar / desactivar ─────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Patch(':id/toggle')
  toggleActiva(@Param('id', ParseIntPipe) id: number) {
    return this.canchasService.toggleActiva(id);
  }

  // ─── Admin: subir foto de cancha ─────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/foto')
  @UseInterceptors(FileInterceptor('foto', {
    storage: diskStorage({
      destination: process.env.UPLOAD_PATH || './uploads',
      filename: (req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase();
        cb(null, `cancha-${req.params.id}-${Date.now()}${ext}`);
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
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  }))
  async subirFoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No se recibió ningún archivo');
    const url = `/uploads/${file.filename}`;
    return this.canchasService.subirFoto(id, url);
  }

  // ─── Admin: agregar foto a galería ──────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/fotos')
  @UseInterceptors(FileInterceptor('foto', {
    storage: diskStorage({
      destination: process.env.UPLOAD_PATH || './uploads',
      filename: (req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase();
        cb(null, `cancha-${req.params.id}-${Date.now()}${ext}`);
      },
    }),
    fileFilter: (req, file, cb) => {
      const allowed = /jpeg|jpg|png|webp/;
      const valid =
        allowed.test(extname(file.originalname).toLowerCase()) &&
        (allowed.test(file.mimetype) || file.mimetype === 'image/jpeg');
      if (valid) { cb(null, true); }
      else { cb(new BadRequestException('Solo se permiten imágenes (jpg, jpeg, png, webp)'), false); }
    },
    limits: { fileSize: 5 * 1024 * 1024 },
  }))
  async agregarFoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No se recibió ningún archivo');
    const url = `/uploads/${file.filename}`;
    return this.canchasService.agregarFoto(id, url);
  }

  // ─── Admin: eliminar foto de galería ────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Delete(':id/fotos/:index')
  eliminarFoto(
    @Param('id', ParseIntPipe) id: number,
    @Param('index', ParseIntPipe) index: number,
  ) {
    return this.canchasService.eliminarFoto(id, index);
  }

  // ─── Admin: bloquear slot ────────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/bloquear')
  bloquearManual(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: BloquearDto,
  ) {
    return this.canchasService.bloquearManual(id, body.fecha, body.hora_inicio, 1);
  }

  // ─── Público: listar tarifas ─────────────────────────────────────────────
  @Get(':id/tarifas')
  listarTarifas(@Param('id', ParseIntPipe) id: number) {
    return this.canchasService.listarTarifas(id);
  }

  // ─── Admin: crear tarifa ─────────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/tarifas')
  crearTarifa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CrearTarifaDto,
  ) {
    return this.canchasService.crearTarifa(id, body);
  }

  // ─── Admin: actualizar tarifa ────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Patch(':id/tarifas/:tarifaId')
  actualizarTarifa(
    @Param('id', ParseIntPipe) id: number,
    @Param('tarifaId', ParseIntPipe) tarifaId: number,
    @Body() body: ActualizarTarifaDto,
  ) {
    return this.canchasService.actualizarTarifa(id, tarifaId, body);
  }

  // ─── Admin: eliminar tarifa ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Delete(':id/tarifas/:tarifaId')
  eliminarTarifa(
    @Param('id', ParseIntPipe) id: number,
    @Param('tarifaId', ParseIntPipe) tarifaId: number,
  ) {
    return this.canchasService.eliminarTarifa(id, tarifaId);
  }
}
