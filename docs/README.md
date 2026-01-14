# Honorel Framework

A Laravel/Symfony-inspired framework for Hono + Bun.

## Quick Start

```typescript
import {
  authRoutes,
  configureCacheFromEnv,
  configureQueueFromEnv,
  configureStorageFromEnv,
  configureMailFromEnv,
  BaseModel,
  Factory,
  Seeder,
} from "honorel";

// Configure services from environment
configureCacheFromEnv();
configureQueueFromEnv();
configureStorageFromEnv();
configureMailFromEnv();

// Mount auth routes
app.route("/api/auth", authRoutes);
```

## CLI (Artisan-style)

```bash
bun hon list                          # Show all commands
bun hon make:model User               # Create model
bun hon make:migration create_users   # Create migration
bun hon migrate                       # Run migrations
```

## Documentation

- [CLI](./cli.md) - Artisan-style commands (make, migrate, seed)
- [Database](./database.md) - Eloquent-style ORM, Factory, Seeder
- [Authentication](./auth.md) - Sessions, API tokens, password reset
- [Middleware](./middleware.md) - CSRF, rate limiting, logging
- [Cache](./cache.md) - Memory and Redis drivers
- [Storage](./storage.md) - Local, S3, and R2 drivers
- [Mail](./mail.md) - Log and Resend drivers
- [Queue](./queue.md) - Job processing with Redis
- [Notifications](./notifications.md) - Multi-channel notifications
- [Scheduler](./scheduler.md) - Cron-like task scheduling
- [Socialite](./socialite.md) - OAuth social authentication
- [Pulse](./pulse.md) - Application monitoring

## Environment Variables

See [.env.example](./env.example.md) for all configuration options.
