import { IsString, IsInt, IsDateString, Min, Max, IsOptional } from 'class-validator';

export class CrearReservaDto {
  @IsInt()
  cancha_id: number;

  @IsString()
  cliente_nombre: string;

  @IsString()
  telefono: string;

  @IsDateString()
  fecha: string;

  @IsInt()
  @Min(6)
  @Max(22)
  hora_inicio: number;

  @IsOptional()
  @IsInt()
  user_id?: number;
}
