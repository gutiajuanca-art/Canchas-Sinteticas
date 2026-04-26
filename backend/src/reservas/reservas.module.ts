import { Module } from '@nestjs/common';
import { ReservasController } from './reservas.controller';
import { ReservasService } from './reservas.service';
import { EventsModule } from '../websockets/events.module';
import { PushModule } from '../push/push.module';

@Module({
  imports: [EventsModule, PushModule],
  controllers: [ReservasController],
  providers: [ReservasService],
})
export class ReservasModule {}
