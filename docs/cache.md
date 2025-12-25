# Cache

## Drivers
- `MemoryDriver` - In-memory (dev/single instance)
- `RedisDriver` - Upstash Redis (production)

## Configuration
```bash
CACHE_DRIVER=redis           # or 'memory'
UPSTASH_REDIS_URL=https://...
UPSTASH_REDIS_TOKEN=xxx
```

```typescript
import { configureCacheFromEnv } from './framework';
configureCacheFromEnv(); // Call on startup
```

## Usage

```typescript
import { cache } from './framework';

// Basic operations
await cache.set('key', value, 3600);  // TTL in seconds
const value = await cache.get<Type>('key');
await cache.delete('key');
await cache.has('key');
await cache.flush();

// Remember pattern (cache or compute)
const user = await cache.remember('user:123', 3600, async () => {
    return await db.select().from(users).where(eq(users.id, '123')).get();
});

// Remember forever
const settings = await cache.rememberForever('app:settings', async () => {
    return await loadSettings();
});
```

## Direct Driver Access
```typescript
import { setCacheDriver, RedisDriver } from './framework';

const redis = new RedisDriver({
    url: 'https://...',
    token: 'xxx',
    prefix: 'myapp:',
});
setCacheDriver(redis);

// Redis-specific methods
await redis.increment('counter');
await redis.decrement('counter');
await redis.ttl('key');
await redis.expire('key', 3600);
```
