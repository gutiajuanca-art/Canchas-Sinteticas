import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as webpush from 'web-push';

@Injectable()
export class PushService implements OnModuleInit {
  constructor(private prisma: PrismaService) {}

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
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      update: { keys: dto.keys, isAdmin: dto.isAdmin ?? false },
      create: { endpoint: dto.endpoint, keys: dto.keys, isAdmin: dto.isAdmin ?? false },
    });
  }

  async unsubscribe(endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { endpoint } });
    return { ok: true };
  }

  async sendToAdmins(payload: { title: string; body: string; url?: string }) {
    if (!process.env.VAPID_PUBLIC_KEY) return;
    const subs = await this.prisma.pushSubscription.findMany({ where: { isAdmin: true } });
    await Promise.allSettled(
      subs.map(sub =>
        webpush
          .sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys as any },
            JSON.stringify(payload),
          )
          .catch(async (err: any) => {
            if (err?.statusCode === 410) {
              await this.prisma.pushSubscription.deleteMany({ where: { endpoint: sub.endpoint } });
            }
          }),
      ),
    );
  }
}
