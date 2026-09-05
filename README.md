# Honorel

A Laravel/Symfony-inspired framework for Hono + Bun. Mainly used for Lunafic.ai

## Features

- **Auth** - Sessions, API tokens, password reset (database-agnostic)
- **Socialite** - OAuth with Google, Apple, Instagram, Naver, TikTok, Kakao, LINE, WeChat
- **Pulse** - Real-time monitoring dashboard for Queues, Performance, and Routes
- **Cache** - Memory and Redis drivers
- **Storage** - Local, S3, and Cloudflare R2 drivers
- **Mail** - Log, Resend, SMTP (Mailhog), and AWS SES drivers
- **Queue** - Sync, Memory, and Redis drivers
- **Notifications** - Multi-channel notifications
- **Scheduler** - Cron-like task scheduling
- **Migrate** - Laravel-style database migrations with rollback support
- **Middleware** - CSRF, rate limiting, logging, and more

## Installation


```bash
bun add honorel
```

## Setup Drivers (Optional)

If you are developing locally and want to install drivers like Mailhog, Redis, or MinIO without Docker, you can run:

```bash
bun run setup:drivers
```


## Quick Start

```typescript
import { Hono } from 'hono';
import {
  Auth,
  DrizzleAuthAdapter,
  authRoutes,
  configureCacheFromEnv,
  configureStorageFromEnv,
  configureMailFromEnv,
  configureQueueFromEnv,
} from 'honorel';
import { db } from './db'; // Your Drizzle DB instance

const app = new Hono();

// Configure services
configureCacheFromEnv();
configureStorageFromEnv();
configureMailFromEnv();
configureQueueFromEnv();

// Configure Auth with Drizzle Adapter
Auth.configure({
  adapter: new DrizzleAuthAdapter(db, {
    // Optional: customize table names
    usersTable: 'users',
    sessionsTable: 'sessions',
  }),
});

// Mount auth routes
app.route('/api/auth', authRoutes);

// Manual Usage (Facade)
app.post('/login', async (c) => {
    const { email, password } = await c.req.json();
    const { user, token } = await Auth.login(email, password);
    return c.json({ user, token });
});

export default app;
```

## Auth Database Adapter

Honorel comes with a built-in **Drizzle ORM** adapter (`DrizzleAuthAdapter`).

To usage it, simply pass your Drizzle instance to the adapter:

```typescript
import { Auth, DrizzleAuthAdapter } from 'honorel';
import { db } from './db';

Auth.configure({
    adapter: new DrizzleAuthAdapter(db)
});
```

You can also create your own adapter by implementing the `AuthDatabaseAdapter` interface.

## Socialite (OAuth)

Laravel-like OAuth authentication:

```typescript
import { Socialite } from 'honorel/socialite';

// Configure providers
Socialite.configure({
    providers: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            redirectUrl: 'http://localhost:3000/auth/google/callback',
        },
    }
});

// Redirect to provider
app.get('/auth/google', (c) => c.redirect(Socialite.driver('google').redirect()));

// Handle callback
app.get('/auth/google/callback', async (c) => {
    const user = await Socialite.driver('google').user(c.req.query('code')!);
    // user.id, user.email, user.name, user.avatar, user.token
});
```

See [docs/socialite.md](./docs/socialite.md) for all providers and configuration.

## Pulse (Monitoring)

Zero-config dashboard for monitoring Queues, Request Performance, and Exceptions:

```typescript
import { Pulse, pulseRoutes, pulsePerformance, recordPulseException } from 'honorel/pulse';

// 1. Configure
Pulse.configure({ enabled: true, path: '/pulse' });

// 2. Add Middleware
app.use('*', pulsePerformance());

// 3. Mount Routes
app.route('/pulse', pulseRoutes);

// 4. Capture Exceptions
app.onError((err, c) => {
    recordPulseException(err, c);
    return c.text('Error', 500);
});
```

Go to `http://localhost:3000/pulse` to view the dashboard. See [docs/pulse.md](./docs/pulse.md) for details.

## Documentation

See the [docs](./docs) directory for detailed documentation on each module.

## License

MIT
