# Lunafic Framework

A Laravel/Symfony-inspired framework for Hono + Bun.

## Quick Start

```typescript
import { 
    authRoutes,
    configureCacheFromEnv,
    configureQueueFromEnv,
    configureStorageFromEnv,
    configureMailFromEnv,
} from './framework';

// Configure services from environment
configureCacheFromEnv();
configureQueueFromEnv();
configureStorageFromEnv();
configureMailFromEnv();

// Mount auth routes
app.route('/api/auth', authRoutes);
```

## Documentation

- [Authentication](./auth.md) - Sessions, API tokens, password reset
- [Middleware](./middleware.md) - CSRF, rate limiting, logging
- [Cache](./cache.md) - Memory and Redis drivers
- [Storage](./storage.md) - Local, S3, and R2 drivers
- [Mail](./mail.md) - Log and Resend drivers
- [Queue](./queue.md) - Job processing with Redis
- [Notifications](./notifications.md) - Multi-channel notifications
- [Scheduler](./scheduler.md) - Cron-like task scheduling

## Environment Variables

See [.env.example](./env.example.md) for all configuration options.
