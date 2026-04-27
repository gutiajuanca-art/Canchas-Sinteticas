import {
  IsString, IsInt, IsDateString, Min, Max, IsOptional,
  IsArray, ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SlotDto {
  @IsInt()
  @Min(6)
  @Max(22)
  hora_inicio: number;
}

export class CrearReservaDto {
  @IsInt()
  cancha_id: number;

  @IsString()
  cliente_nombre: string;

  @IsString()
  telefono: string;

  @IsDateString()
  fecha: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SlotDto)
  slots: SlotDto[];

  @IsOptional()
  @IsInt()
  user_id?: number;

  @IsOptional()
  @IsString()
  comprobante_url?: string;
}
