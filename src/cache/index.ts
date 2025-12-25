/**
 * Cache Manager
 * Facade for cache operations with driver abstraction
 */

import { type CacheDriver, MemoryDriver } from './drivers/MemoryDriver';
import { RedisDriver, createRedisDriver } from './drivers/RedisDriver';

export type { CacheDriver };

// Default cache instance
let cacheInstance: CacheDriver = new MemoryDriver();

/**
 * Set the cache driver
 */
export function setCacheDriver(driver: CacheDriver): void {
    cacheInstance = driver;
}

/**
 * Get the current cache driver
 */
export function getCacheDriver(): CacheDriver {
    return cacheInstance;
}

/**
 * Configure cache from environment
 */
export function configureCacheFromEnv(): void {
    const driver = process.env.CACHE_DRIVER || 'memory';

    if (driver === 'redis') {
        try {
            cacheInstance = createRedisDriver();
            console.log('[CACHE] Using Redis driver');
        } catch (error) {
            console.warn('[CACHE] Failed to create Redis driver, falling back to memory:', error);
            cacheInstance = new MemoryDriver();
        }
    } else {
        cacheInstance = new MemoryDriver();
    }
}

/**
 * Cache facade - convenient static-like access
 */
export const cache = {
    async get<T>(key: string): Promise<T | null> {
        return cacheInstance.get<T>(key);
    },

    async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
        return cacheInstance.set(key, value, ttlSeconds);
    },

    async delete(key: string): Promise<boolean> {
        return cacheInstance.delete(key);
    },

    async has(key: string): Promise<boolean> {
        return cacheInstance.has(key);
    },

    async flush(): Promise<void> {
        return cacheInstance.flush();
    },

    /**
     * Remember a value - get from cache or compute and store
     */
    async remember<T>(
        key: string,
        ttlSeconds: number,
        callback: () => Promise<T>
    ): Promise<T> {
        const cached = await cacheInstance.get<T>(key);
        if (cached !== null) {
            return cached;
        }

        const value = await callback();
        await cacheInstance.set(key, value, ttlSeconds);
        return value;
    },

    /**
     * Remember forever - get from cache or compute and store without expiry
     */
    async rememberForever<T>(key: string, callback: () => Promise<T>): Promise<T> {
        const cached = await cacheInstance.get<T>(key);
        if (cached !== null) {
            return cached;
        }

        const value = await callback();
        await cacheInstance.set(key, value);
        return value;
    },
};

export { MemoryDriver, RedisDriver, createRedisDriver };
