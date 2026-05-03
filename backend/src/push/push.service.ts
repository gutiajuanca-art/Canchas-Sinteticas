import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import * as webpush from 'web-push';

const CACHE_PUSH_ADMIN_SUBS = 'push:admin:subs';
const TTL_PUSH_SUBS = 300; // 5 minutos

@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger('PushService');

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  onModuleInit() {
    const pub  = process.env.VAPID_PUBLIC_KEY;
    const priv = process.env.VAPID_PRIVATE_KEY;
    const mail = process.env.VAPID_EMAIL || 'mailto:admin@canchas.com';
    if (pub && priv) {
      webpush.setVapidDetails(mail, pub, priv);
    }
  }

  getPublicKey(): string {
    return process.env.VAPID_PUBLIC_KEY || '';
  }

  async subscribe(dto: { endpoint: string; keys: any; isAdmin?: boolean }) {
    const result = await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      update: { keys: dto.keys, isAdmin: dto.isAdmin ?? false },
      create: { endpoint: dto.endpoint, keys: dto.keys, isAdmin: dto.isAdmin ?? false },
    });
    // Invalida cache de suscripciones admin al agregar una nueva
    if (dto.isAdmin) await this.redis.del(CACHE_PUSH_ADMIN_SUBS);
    return result;
  }

  async unsubscribe(endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { endpoint } });
    await this.redis.del(CACHE_PUSH_ADMIN_SUBS);
    return { ok: true };
  }

  async sendToAdmins(payload: { title: string; body: string; url?: string }) {
    if (!process.env.VAPID_PUBLIC_KEY) return;

    // Suscripciones cacheadas: evita una query a BD en cada reserva creada
    const subs = await this.redis.cached(CACHE_PUSH_ADMIN_SUBS, TTL_PUSH_SUBS, () =>
      this.prisma.pushSubscription.findMany({ where: { isAdmin: true } }),
    );

    if (subs.length === 0) return;

    const staleEndpoints: string[] = [];

    await Promise.allSettled(
      subs.map(sub =>
        webpush
          .sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys as any },
            JSON.stringify(payload),
          )
          .catch(async (err: any) => {
            if (err?.statusCode === 410) {
              // Suscripción expirada — marcar para limpiar
              staleEndpoints.push(sub.endpoint);
            } else {
              this.logger.warn(`Push failed for endpoint ${sub.endpoint.slice(-20)}: ${err?.message}`);
            }
          }),
      ),
    );

    // Limpiar suscripciones expiradas y refrescar cache
    if (staleEndpoints.length > 0) {
      await this.prisma.pushSubscription.deleteMany({
        where: { endpoint: { in: staleEndpoints } },
      });
      await this.redis.del(CACHE_PUSH_ADMIN_SUBS);
      this.logger.log(`Removed ${staleEndpoints.length} stale push subscription(s)`);
    }
  }
}
