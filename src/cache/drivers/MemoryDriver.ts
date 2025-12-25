/**
 * Cache Driver Interface
 */
export interface CacheDriver {
    get<T>(key: string): Promise<T | null>;
    set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
    delete(key: string): Promise<boolean>;
    has(key: string): Promise<boolean>;
    flush(): Promise<void>;
}

/**
 * In-memory cache driver
 * Good for development and single-instance deployments
 */
export class MemoryDriver implements CacheDriver {
    private cache = new Map<string, { value: unknown; expiresAt: number | null }>();

    async get<T>(key: string): Promise<T | null> {
        const entry = this.cache.get(key);
        if (!entry) return null;

        if (entry.expiresAt && entry.expiresAt < Date.now()) {
            this.cache.delete(key);
            return null;
        }

        return entry.value as T;
    }

    async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
        const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
        this.cache.set(key, { value, expiresAt });
    }

    async delete(key: string): Promise<boolean> {
        return this.cache.delete(key);
    }

    async has(key: string): Promise<boolean> {
        const value = await this.get(key);
        return value !== null;
    }

    async flush(): Promise<void> {
        this.cache.clear();
    }
}
