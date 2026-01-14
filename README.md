# Honorel (AI Generated)

A Laravel/Symfony-inspired framework for Hono + Bun for personal use.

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
import { Hono } from "hono";
import {
  Auth,
  DrizzleAuthAdapter,
  authRoutes,
  configureCacheFromEnv,
  configureStorageFromEnv,
  configureMailFromEnv,
  configureQueueFromEnv,
} from "honorel";
import { db } from "./db"; // Your Drizzle DB instance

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
    usersTable: "users",
    sessionsTable: "sessions",
  }),
});

// Mount auth routes
app.route("/api/auth", authRoutes);

// Manual Usage (Facade)
app.post("/login", async (c) => {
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
import { Auth, DrizzleAuthAdapter } from "honorel";
import { db } from "./db";

Auth.configure({
  adapter: new DrizzleAuthAdapter(db),
});
```

You can also create your own adapter by implementing the `AuthDatabaseAdapter` interface.

## Socialite (OAuth)

Laravel-like OAuth authentication:

```typescript
import { Socialite } from "honorel/socialite";

// Configure providers
Socialite.configure({
  providers: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      redirectUrl: "http://localhost:3000/auth/google/callback",
    },
  },
});

// Redirect to provider
app.get("/auth/google", (c) =>
  c.redirect(Socialite.driver("google").redirect())
);

// Handle callback
app.get("/auth/google/callback", async (c) => {
  const user = await Socialite.driver("google").user(c.req.query("code")!);
  // user.id, user.email, user.name, user.avatar, user.token
});
```

See [docs/socialite.md](./docs/socialite.md) for all providers and configuration.

## Pulse (Monitoring)

Zero-config dashboard for monitoring Queues, Request Performance, and Exceptions:

```typescript
import {
  Pulse,
  pulseRoutes,
  pulsePerformance,
  recordPulseException,
} from "honorel/pulse";

// 1. Configure
Pulse.configure({ enabled: true, path: "/pulse" });

// 2. Add Middleware
app.use("*", pulsePerformance());

// 3. Mount Routes
app.route("/pulse", pulseRoutes);

// 4. Capture Exceptions
app.onError((err, c) => {
  recordPulseException(err, c);
  return c.text("Error", 500);
});
```

Go to `http://localhost:3000/pulse` to view the dashboard. See [docs/pulse.md](./docs/pulse.md) for details.

## Migrations (Laravel-style)

Honorel includes a complete Laravel-style migration system:

### Commands

```bash
# Run pending migrations
bun run hon migrate

# Rollback last batch
bun run hon migrate:rollback

# Drop all tables and re-run migrations
bun run hon migrate:fresh --force

# Show migration status
bun run hon migrate:status

# Create new migration
bun run hon make:migration create_posts_table
```

### Migration Files

Migrations are stored in `src/database/migrations/` and use the Migration class:

```typescript
import { Migration, TableBuilder } from "honorel";

export default class CreatePostsTable extends Migration {
  async up(): Promise<void> {
    await this.createTable("posts", (table: TableBuilder) => {
      table.id();
      table.string("title");
      table.text("content").nullable();
      table.foreignId("user_id");
      table.timestamps();
    });
  }

  async down(): Promise<void> {
    await this.dropTable("posts");
  }
}
```

### Auto Schema Regeneration

When you run `migrate` or `migrate:fresh`, Honorel automatically regenerates your Drizzle schema from the database using `drizzle-kit pull`. This means:

1. **Migrations are the source of truth** (like Laravel)
2. **Schema is auto-generated** (no manual TypeScript schema maintenance)
3. **Type safety is preserved** via auto-generated types

Use `--no-pull` to skip schema regeneration:

```bash
bun run hon migrate --no-pull
```

## Seeders

Database seeders populate your database with default data:

```bash
# Run all seeders (via DatabaseSeeder)
bun run hon db:seed

# Run specific seeder
bun run hon db:seed UserSeeder

# Create new seeder
bun run hon make:seeder CustomerSeeder
```

### Seeder Files

```typescript
import { Seeder } from "honorel";
import { db } from "../index";
import { users } from "../schema";

export class UserSeeder extends Seeder {
  async run(): Promise<void> {
    await db.insert(users).values({
      id: crypto.randomUUID(),
      name: "Admin User",
      email: "admin@example.com",
    });
  }
}

export default UserSeeder;
```

## Documentation

See the [docs](./docs) directory for detailed documentation on each module.

## License

MIT
