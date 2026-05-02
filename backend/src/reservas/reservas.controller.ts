import {
  Controller,
  Get,
  Post,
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
  Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { ReservasService } from './reservas.service';
import { CrearReservaDto } from './reservas.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { JwtClienteGuard } from '../auth/jwt-cliente.guard';
import { IsOptional, IsString } from 'class-validator';

class RechazarDto {
  @IsOptional()
  @IsString()
  motivo?: string;
}

const multerConfig = {
  storage: diskStorage({
    destination: process.env.UPLOAD_PATH || './uploads',
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, `comprobante-${uniqueSuffix}${extname(file.originalname)}`);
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
  limits: { fileSize: 5 * 1024 * 1024 },
};

@Controller('reservas')
export class ReservasController {
  constructor(private reservasService: ReservasService) {}

  // ─── Público: mis reservas por teléfono ─────────────────────────────────
  // IMPORTANTE: debe estar ANTES de @Get(':id') para evitar conflicto de rutas
  @Get('mis')
  misReservas(@Query('telefono') telefono: string) {
    if (!telefono) throw new BadRequestException('Parámetro telefono requerido');
    return this.reservasService.misReservas(telefono);
  }

  // ─── Público: subir comprobante antes de crear reserva ──────────────────
  @Post('upload-comprobante')
  @UseInterceptors(FileInterceptor('comprobante', multerConfig))
  async uploadComprobanteTemp(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No se recibió ningún archivo');
    return { url: `/uploads/${file.filename}` };
  }

  // ─── Público: crear reserva ──────────────────────────────────────────────
  @Post()
  crear(@Body() dto: CrearReservaDto) {
    return this.reservasService.crear(dto);
  }

  // ─── Público: detalle de reserva ─────────────────────────────────────────
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.reservasService.findOne(id);
  }

  // ─── Público: marcar pago en efectivo ───────────────────────────────────
  @Patch(':id/efectivo')
  marcarEfectivo(@Param('id', ParseIntPipe) id: number) {
    return this.reservasService.marcarEfectivo(id);
  }

  // ─── Público: subir comprobante ──────────────────────────────────────────
  @Post(':id/comprobante')
  @UseInterceptors(FileInterceptor('comprobante', multerConfig))
  async subirComprobante(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No se recibió ningún archivo');
    const url = `/uploads/${file.filename}`;
    return this.reservasService.subirComprobante(id, url);
  }

  // ─── Admin: listar todas (con filtros) ───────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get()
  listarTodas(
    @Query('estado') estado?: string,
    @Query('fecha') fecha?: string,
    @Query('soloFuturas') soloFuturas?: string,
    @Query('historial') historial?: string,
  ) {
    return this.reservasService.listarTodas({
      estado,
      fecha,
      soloFuturas: soloFuturas === 'true',
      soloPassadas: historial === 'true',
    });
  }

  // ─── Admin: aprobar ──────────────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Patch(':id/aprobar')
  aprobar(@Param('id', ParseIntPipe) id: number) {
    return this.reservasService.aprobar(id);
  }

  // ─── Admin: rechazar ─────────────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Patch(':id/rechazar')
  rechazar(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RechazarDto,
  ) {
    return this.reservasService.rechazar(id, body.motivo);
  }

  // ─── Admin: eliminar reserva rechazada ───────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.reservasService.eliminar(id);
  }

  // ─── Cliente: canjear puntos ─────────────────────────────────────────────
  @UseGuards(JwtClienteGuard)
  @Patch(':id/canjear-puntos')
  canjearPuntos(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    return this.reservasService.canjearPuntos(id, req.user.userId);
  }
}
