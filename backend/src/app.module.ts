import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { CanchasModule } from './canchas/canchas.module';
import { ReservasModule } from './reservas/reservas.module';
import { AuthModule } from './auth/auth.module';
import { UploadsModule } from './uploads/uploads.module';
import { EventsModule } from './websockets/events.module';
import { ConfiguracionModule } from './configuracion/configuracion.module';
import { PushModule } from './push/push.module';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    AuthModule,
    CanchasModule,
    ReservasModule,
    UploadsModule,
    EventsModule,
    ConfiguracionModule,
    PushModule,
  ],
})
export class AppModule {}
