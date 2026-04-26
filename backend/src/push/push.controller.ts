import { Controller, Post, Delete, Get, Body } from '@nestjs/common';
import { PushService } from './push.service';
import { IsString, IsBoolean, IsOptional, IsObject } from 'class-validator';

class SubscribeDto {
  @IsString() endpoint: string;
  @IsObject() keys: Record<string, string>;
  @IsOptional() @IsBoolean() isAdmin?: boolean;
}

class UnsubscribeDto {
  @IsString() endpoint: string;
}

@Controller('push')
export class PushController {
  constructor(private pushService: PushService) {}

  @Get('vapid-key')
  getVapidKey() {
    return { publicKey: this.pushService.getPublicKey() };
  }

  @Post('subscribe')
  subscribe(@Body() dto: SubscribeDto) {
    return this.pushService.subscribe(dto);
  }

  @Delete('unsubscribe')
  unsubscribe(@Body() dto: UnsubscribeDto) {
    return this.pushService.unsubscribe(dto.endpoint);
  }
}
