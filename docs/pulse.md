# Honorel Pulse - System Monitoring

Honorel Pulse is a unified dashboard for monitoring your application's health, performance, and queues.

## Features

- **Queue Status**: Real-time view of Waiting, Active, and Failed jobs (Redis required).
- **Performance**: Track slow routes and request throughput.
- **Exceptions**: View recent exceptions with stack traces.
- **System**: Monitor memory usage.
- **Lightweight**: Single-file UI, no build step required.

## Installation

Pulse is included in `honorel`. To enable it:

1. Enable it in your configuration (usually via env).
2. Mount the routes.

## Configuration

In your main application file (e.g., `src/index.ts`):

```typescript
import { Hono } from 'hono';
import { 
    Pulse, 
    pulseRoutes, 
    pulsePerformance, 
    recordPulseException,
    RedisPulseStorage 
} from 'honorel/pulse';
import { createRedisDriver } from 'honorel';

const app = new Hono();

// 1. Configure Pulse
Pulse.configure({
    enabled: process.env.PULSE_ENABLED === 'true',
    path: '/pulse',
    // Use Redis for production persistence
    storage: new RedisPulseStorage(createRedisDriver()), 
    recorders: {
        requests: true,
        exceptions: true,
        system: true,
    },
    thresholds: {
        slowRoute: 1000, // Log routes slower than 1s
    }
});

// 2. Add Performance Middleware
app.use('*', pulsePerformance());

// 3. Mount Pulse Dashboard
app.route('/pulse', pulseRoutes);

// 4. Record Exceptions
app.onError((err, c) => {
    recordPulseException(err, c);
    return c.text('Internal Server Error', 500);
});
```

## Accessing the Dashboard

Visit `/pulse` in your browser.

- **Theme**: Supports Light/Dark mode (auto-detected).
- **Updates**: Auto-refreshes every 5 seconds.

## Architecture

Pulse uses a simple storage interface (`PulseStorage`) with two built-in drivers:

- `MemoryPulseStorage`: Stores data in an in-memory array. Good for local dev, but data is lost on restart.
- `RedisPulseStorage`: Stores data in Redis lists and sets. Recommended for production.

The Dashboard is a server-rendered HTML page powered by **Alpine.js** that polls the `/pulse/stats` JSON endpoint.
