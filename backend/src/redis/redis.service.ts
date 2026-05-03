import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('RedisService');
  private client: Redis;

  onModuleInit() {
    this.client = new Redis(process.env.REDIS_URL || 'redis://redis:6379', {
      lazyConnect: false,
      retryStrategy: (times) => Math.min(times * 200, 5000),
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
    });
    this.client.on('connect', () => this.logger.log('Redis connected'));
    this.client.on('error', (err) => this.logger.warn(`Redis error: ${err.message}`));
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  // get-or-set: si Redis falla, transparently cae en la BD
  async cached<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
    try {
      const raw = await this.client.get(key);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      // Redis no disponible — sirve desde la fuente
    }
    const value = await fn();
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      // escritura fallida — no crítico
    }
    return value;
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    try {
      await this.client.del(...keys);
    } catch {
      // ignorar errores de invalidación — el TTL eventualmente expira
    }
  }
}
