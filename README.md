# Honorel

A Laravel/Symfony-inspired framework for Hono + Bun.

## Features

- **Auth** - Sessions, API tokens, password reset (database-agnostic)
- **Cache** - Memory and Redis drivers
- **Storage** - Local, S3, and Cloudflare R2 drivers
- **Mail** - Log and Resend drivers
- **Queue** - Sync, Memory, and Redis drivers
- **Notifications** - Multi-channel notifications
- **Scheduler** - Cron-like task scheduling
- **Middleware** - CSRF, rate limiting, logging, and more

## Installation

```bash
bun add honorel
```

## Quick Start

```typescript
import { Hono } from 'hono';
import {
  configureAuth,
  authRoutes,
  configureCacheFromEnv,
  configureStorageFromEnv,
  configureMailFromEnv,
  configureQueueFromEnv,
} from 'honorel';

const app = new Hono();

// Configure services from environment
configureCacheFromEnv();
configureStorageFromEnv();
configureMailFromEnv();
configureQueueFromEnv();

// Configure auth with your database adapter
configureAuth({
  adapter: yourDatabaseAdapter,
});

// Mount auth routes
app.route('/api/auth', authRoutes);

export default app;
```

## Auth Database Adapter

Honorel's auth module is database-agnostic. You need to provide an adapter that implements the `AuthDatabaseAdapter` interface:

```typescript
import type { AuthDatabaseAdapter } from 'honorel/auth';

const myAdapter: AuthDatabaseAdapter = {
  async findUserByEmail(email) {
    // Your database query
  },
  async createUser(data) {
    // Your database insert
  },
  // ... implement other methods
};

configureAuth({ adapter: myAdapter });
```

## Documentation

See the [docs](./docs) directory for detailed documentation on each module.

## License

MIT
