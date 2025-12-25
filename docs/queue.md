# Queue

## Drivers
- `SyncDriver` - Immediate execution (dev)
- `MemoryQueueDriver` - In-memory queue (testing)
- `RedisQueueDriver` - Upstash Redis (production)

## Configuration
```bash
QUEUE_DRIVER=redis           # or 'memory', 'sync'
UPSTASH_REDIS_URL=https://...
UPSTASH_REDIS_TOKEN=xxx
```

```typescript
import { configureQueueFromEnv } from './framework';
configureQueueFromEnv();
```

## Usage

### Dispatching Jobs
```typescript
import { queue } from './framework';

// Dispatch immediately
await queue.dispatch('send-email', { userId: '123', template: 'welcome' });

// Dispatch with delay (ms)
await queue.dispatch('remind-user', { userId: '123' }, 60000); // 1 minute
```

### Registering Handlers
```typescript
import { registerJobHandler } from './framework';

registerJobHandler<{ userId: string }>('send-email', async (data) => {
    const user = await getUser(data.userId);
    await mail.send({ to: user.email, ... });
});
```

### Processing Jobs

```typescript
// Process batch
const processed = await queue.processJobs(10);

// Start worker loop
const stop = await queue.startWorker(1000); // Poll every 1s

// Stop worker
stop();
```

## Redis Queue Features

The Redis driver includes:
- **Visibility timeout**: Jobs re-queue if worker crashes
- **Exponential backoff**: Failed jobs retry with increasing delays
- **Max attempts**: Jobs fail permanently after 3 attempts
- **Stale job reclamation**: Recover jobs from dead workers

```typescript
import { RedisQueueDriver } from './framework';

const queue = new RedisQueueDriver({
    url: '...',
    token: '...',
    queueName: 'emails',
    visibilityTimeoutMs: 30000,
});

// Reclaim stale jobs (call periodically)
await queue.reclaimStaleJobs();
```
