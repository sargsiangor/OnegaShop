import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class ProductRedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProductRedisService.name);
  private client: Redis;

  onModuleInit() {
    if (process.env.REDIS_URL) {
      this.client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2 });
    } else {
      this.client = new Redis({
        host: process.env.REDIS_HOST || 'redis',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
        maxRetriesPerRequest: 2,
      });
    }

    this.client.on('error', (err) => {
      this.logger.error(`Redis error: ${err.message}`);
    });
  }

  onModuleDestroy() {
    this.client?.disconnect();
  }

  async claimOnce(key: string, ttlSeconds: number): Promise<boolean> {
    const res = await this.client.set(key, '1', 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  }

  async acquireLock(key: string, token: string, ttlSeconds: number): Promise<boolean> {
    const res = await this.client.set(key, token, 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  }

  async releaseLock(key: string, token: string): Promise<void> {
    const script =
      'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end';
    await this.client.eval(script, 1, key, token);
  }

  async pfAddAndCount(key: string, element: string, ttlSeconds?: number): Promise<number> {
    await this.client.pfadd(key, element);
    if (ttlSeconds && ttlSeconds > 0) {
      const currentTtl = await this.client.ttl(key);
      if (currentTtl < 0) {
        await this.client.expire(key, ttlSeconds);
      }
    }
    return this.client.pfcount(key);
  }

  async pfCountUnion(keys: string[]): Promise<number> {
    if (!keys.length) return 0;
    return this.client.pfcount(...keys);
  }

  async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!this.client) return;
    await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (!this.client) return null;
    const raw = await this.client.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async deleteKey(key: string): Promise<void> {
    if (!this.client) return;
    await this.client.del(key);
  }

  async incrWithTtl(key: string, ttlSeconds: number): Promise<number> {
    if (!this.client) return 1;
    const count = await this.client.incr(key);
    if (count === 1 && ttlSeconds > 0) {
      await this.client.expire(key, ttlSeconds);
    }
    return count;
  }

  async getNumber(key: string): Promise<number> {
    if (!this.client) return 0;
    const val = await this.client.get(key);
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
}
