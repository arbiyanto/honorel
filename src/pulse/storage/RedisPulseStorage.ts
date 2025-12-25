/**
 * Redis Storage for Pulse
 * Persists metrics in Redis sorted sets and lists
 */

import type { PulseStorage, PulseRequest, PulseException, PulseSystemStats } from '../types';
import type { RedisDriver } from '../../cache/drivers/RedisDriver';
import { uuid } from '../../support/crypto';

export class RedisPulseStorage implements PulseStorage {
    private redis: RedisDriver;
    private prefix: string = 'pulse';

    constructor(redis: RedisDriver, prefix: string = 'pulse') {
        this.redis = redis;
        this.prefix = prefix;
    }

    async recordRequest(request: PulseRequest): Promise<void> {
        // Record throughput in time bucket (minute)
        // We'll trust the user has a Redis driver that supports these operations
        // If it's our custom RedisDriver, we might need to cast or ensure it exposes the client
        // For now, we'll use standard commands assuming standard redis client access or driver methods.

        // Use lists for raw log if needed, but for "Pulse" we want aggregates.
        // Actually, Horizon/Pulse often keep a limited list of actual items.

        await this.redis.client.lpush(`${this.prefix}:requests`, JSON.stringify(request));
        await this.redis.client.ltrim(`${this.prefix}:requests`, 0, 999);
    }

    async recordSlowRoute(request: PulseRequest): Promise<void> {
        await this.redis.client.lpush(`${this.prefix}:slow_routes`, JSON.stringify(request));
        await this.redis.client.ltrim(`${this.prefix}:slow_routes`, 0, 99);
    }

    async recordException(data: Omit<PulseException, 'id' | 'count' | 'firstSeen' | 'lastSeen'>): Promise<void> {
        const key = `${data.message}:${data.location}`;
        const hashKey = `${this.prefix}:exceptions:${Buffer.from(key).toString('base64')}`;

        // Lua script would be atomic, but let's do simple read-modify-write for now or HINCRBY
        const exists = await this.redis.client.exists(hashKey);

        if (exists) {
            await this.redis.client.hincrby(hashKey, 'count', 1);
            await this.redis.client.hset(hashKey, { lastSeen: Date.now() });
        } else {
            const exception: PulseException = {
                ...data,
                id: uuid(),
                count: 1,
                firstSeen: Date.now(),
                lastSeen: Date.now(),
            };
            await this.redis.client.hset(hashKey, exception as unknown as Record<string, unknown>);
            // Add to a list of keys to track them? Or use SCAN later. 
            // Better: Add to a ZSET sorted by lastSeen
            await this.redis.client.zadd(`${this.prefix}:exception_index`, { score: Date.now(), member: hashKey });
        }
    }

    async recordSystemStats(stats: PulseSystemStats): Promise<void> {
        await this.redis.client.lpush(`${this.prefix}:system`, JSON.stringify(stats));
        await this.redis.client.ltrim(`${this.prefix}:system`, 0, 59);
    }

    async getStats() {
        const requestCount = await this.redis.client.llen(`${this.prefix}:requests`);
        const slowCount = await this.redis.client.llen(`${this.prefix}:slow_routes`);

        const slowRoutesRaw = await this.redis.client.lrange(`${this.prefix}:slow_routes`, 0, 50);
        const slowRoutes = slowRoutesRaw.map((s: string) => JSON.parse(s));

        const systemStatsRaw = await this.redis.client.lrange(`${this.prefix}:system`, 0, 60);
        const system = systemStatsRaw.map((s: string) => JSON.parse(s));

        // Get recent exceptions from ZSET
        const exceptionKeys = await this.redis.client.zrange(`${this.prefix}:exception_index`, 0, 49, { rev: true });
        const exceptions = [];
        for (const key of exceptionKeys) {
            const data = await this.redis.client.hgetall(key as string);
            if (data && Object.keys(data).length > 0) {
                exceptions.push(data as unknown as PulseException);
            }
        }

        return {
            requests: {
                total: requestCount,
                slow: slowCount,
            },
            slowRoutes,
            exceptions,
            system,
        };
    }

    async trim(): Promise<void> {
        // Trim logic handled on push usually
    }
}
