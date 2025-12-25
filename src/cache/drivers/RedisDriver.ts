/**
 * Redis Cache Driver
 * Uses Upstash Redis for serverless-friendly caching
 */

import { Redis } from '@upstash/redis';
import type { CacheDriver } from './MemoryDriver';

export class RedisDriver implements CacheDriver {
    public readonly client: Redis;
    private prefix: string;

    constructor(options: { url: string; token: string; prefix?: string }) {
        this.client = new Redis({
            url: options.url,
            token: options.token,
        });
        this.prefix = options.prefix || 'cache:';
    }

    private key(k: string): string {
        return `${this.prefix}${k}`;
    }

    async get<T>(key: string): Promise<T | null> {
        const value = await this.client.get<T>(this.key(key));
        return value;
    }

    async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
        if (ttlSeconds) {
            await this.client.set(this.key(key), value, { ex: ttlSeconds });
        } else {
            await this.client.set(this.key(key), value);
        }
    }

    async delete(key: string): Promise<boolean> {
        const result = await this.client.del(this.key(key));
        return result > 0;
    }

    async has(key: string): Promise<boolean> {
        const result = await this.client.exists(this.key(key));
        return result > 0;
    }

    async flush(): Promise<void> {
        // Get all keys with prefix and delete them
        const keys = await this.client.keys(`${this.prefix}*`);
        if (keys.length > 0) {
            await this.client.del(...keys);
        }
    }

    /**
     * Increment a value
     */
    async increment(key: string, by: number = 1): Promise<number> {
        return this.client.incrby(this.key(key), by);
    }

    /**
     * Decrement a value
     */
    async decrement(key: string, by: number = 1): Promise<number> {
        return this.client.decrby(this.key(key), by);
    }

    /**
     * Get remaining TTL in seconds
     */
    async ttl(key: string): Promise<number> {
        return this.client.ttl(this.key(key));
    }

    /**
     * Set expiration on existing key
     */
    async expire(key: string, ttlSeconds: number): Promise<boolean> {
        const result = await this.client.expire(this.key(key), ttlSeconds);
        return result > 0;
    }
}

/**
 * Create Redis driver from environment variables
 */
export function createRedisDriver(): RedisDriver {
    const url = process.env.UPSTASH_REDIS_URL;
    const token = process.env.UPSTASH_REDIS_TOKEN;

    if (!url || !token) {
        throw new Error('UPSTASH_REDIS_URL and UPSTASH_REDIS_TOKEN must be set');
    }

    return new RedisDriver({ url, token });
}
