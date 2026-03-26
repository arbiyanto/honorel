# Honorel Migrate - Laravel-style Database Migrations

A safer migration system inspired by Laravel's approach, designed to prevent common pitfalls like `db:push` vs `db:migrate` desync.

## Why This Approach?

Drizzle ORM's default migration system has some issues:

1. **`db:push` bypasses migration tracking** - Tables get created but migrations aren't recorded
2. **Hash-based tracking** - Can conflict between different environments
3. **No rollback support** - Can't undo migrations
4. **No status checking** - Hard to see what's applied/pending

Honorel Migrate solves these by:

- **Filename-based tracking** - Uses migration filename, not hash
- **Batch-based rollbacks** - Roll back the last batch of migrations
- **Status command** - See exactly what's applied and pending
- **No `push` equivalent** - Forces use of proper migrations only

## Installation

The `postgres` package is required:

```bash
bun add postgres
```

## Quick Start

### 1. Create a Migrator Instance

```typescript
import { Migrator } from 'honorel/migrate';

const migrator = new Migrator({
    databaseUrl: process.env.DATABASE_URL!,
    migrationsDir: './migrations',
    tableName: 'migrations', // optional, default: 'migrations'
    schema: 'public',        // optional, default: 'public'
});
```

### 2. Create a Migration

```typescript
// Creates: 20260326120000_add_users_table.sql
await migrator.create('add users table');
```

### 3. Run Migrations

```typescript
const result = await migrator.migrate();
console.log(`Applied ${result.applied.length} migrations`);
```

### 4. Check Status

```typescript
const status = await migrator.status();
// [
//   { name: '0001_create_users', applied: true, batch: 1 },
//   { name: '0002_create_posts', applied: false },
// ]
```

## CLI Usage

```bash
# Set database URL
export DATABASE_URL="postgresql://user:pass@localhost:5432/mydb"

# Show status
bun run migrate status

# Run pending migrations
bun run migrate migrate

# Rollback last batch
bun run migrate rollback

# Drop all tables and re-run (CAUTION!)
bun run migrate fresh

# Create a new migration
bun run migrate create "add email to users"
```

## Migration File Format

```sql
-- Migration: add users table
-- Created: 2026-03-26T12:00:00.000Z

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT NOW()
);

--> statement-breakpoint

CREATE INDEX idx_users_email ON users(email);
```

The `--> statement-breakpoint` separates individual SQL statements.

## Rollback Files (Optional)

To support rollbacks, create a `.down.sql` file:

```
migrations/
├── 20260326120000_add_users_table.sql
└── 20260326120000_add_users_table.down.sql
```

The `.down.sql` file contains the reverse migration:

```sql
DROP TABLE users;
```

## API Reference

### `Migrator`

```typescript
const migrator = new Migrator(config);
```

#### Config Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `databaseUrl` | `string` | required | PostgreSQL connection URL |
| `migrationsDir` | `string` | required | Directory containing migration files |
| `tableName` | `string` | `'migrations'` | Table to track migrations |
| `schema` | `string` | `'public'` | Schema for migrations table |
| `statementSeparator` | `string` | `'--> statement-breakpoint'` | SQL statement separator |
| `log` | `(msg: string) => void` | `console.log` | Log function |

#### Methods

| Method | Description |
|--------|-------------|
| `status()` | Get migration status (applied/pending) |
| `migrate()` | Run pending migrations |
| `rollback()` | Rollback last batch |
| `reset()` | Remove all migration records |
| `fresh()` | Drop schema and re-run all migrations |
| `create(name)` | Create a new migration file |
| `disconnect()` | Close database connection |

### Convenience Functions

```typescript
import { migrate, migrateStatus, migrateRollback, migrateFresh } from 'honorel/migrate';

// Quick migrate
await migrate({ databaseUrl: '...', migrationsDir: './migrations' });

// Quick status
await migrateStatus({ databaseUrl: '...', migrationsDir: './migrations' });
```

## Best Practices

1. **Never use `db:push`** - Always use `migrate` to keep tracking in sync
2. **Keep migration files in git** - Never delete applied migrations
3. **Use transactions** - Migrations run in transactions automatically
4. **Test rollbacks** - Create `.down.sql` files for important migrations
5. **Check status before deploying** - Ensure local is in sync with production

## Comparison with Drizzle

| Feature | Drizzle (default) | Honorel Migrate |
|---------|-------------------|-----------------|
| Tracking | Hash-based | Filename-based |
| Rollback | No | Yes (by batch) |
| Status | No | Yes |
| Push bypass | Yes (dangerous) | No |
| Batch tracking | No | Yes |
| Fresh reset | Manual | Built-in |

## Integration with numeriya-hono

```typescript
// scripts/run-migrations.ts
import { Migrator } from 'honorel/migrate';

const migrator = new Migrator({
    databaseUrl: process.env.DATABASE_URL!,
    migrationsDir: './drizzle',
    tableName: 'migrations', // Note: different from drizzle's __drizzle_migrations
});

await migrator.migrate();
await migrator.disconnect();
```

## License

MIT
