# CLI (Artisan-style Commands)

Honorel provides a Laravel-style Artisan CLI for scaffolding and database management.

## Quick Start

```bash
# From your project directory
bun run ../honorel/bin/hon.ts <command>

# Examples
bun hon list
bun hon make:model User
bun hon migrate
bun hon regenerate:indexes
```

---

## Available Commands

### General

| Command              | Description                                                              |
| -------------------- | ------------------------------------------------------------------------ |
| `list`               | Show all available commands                                              |
| `regenerate:indexes` | Regenerate all index.ts files for models, migrations, seeders, factories |

### Make Commands (Scaffolding)

| Command                 | Description                 |
| ----------------------- | --------------------------- |
| `make:model {name}`     | Create a new Eloquent model |
| `make:service {name}`   | Create a new service class  |
| `make:route {name}`     | Create a new route file     |
| `make:migration {name}` | Create a new migration      |
| `make:seeder {name}`    | Create a new seeder         |
| `make:factory {name}`   | Create a new factory        |

### Database Commands

| Command                 | Description                 |
| ----------------------- | --------------------------- |
| `migrate`               | Run pending migrations      |
| `migrate:rollback`      | Rollback last batch         |
| `migrate:status`        | Show migration status       |
| `migrate:fresh --force` | Drop all tables, re-migrate |
| `db:seed`               | Run seeders                 |
| `db:seed --class=Name`  | Run specific seeder         |

---

## Auto-generated Index Files

Honorel automatically generates `index.ts` files for models, migrations, seeders, and factories. These files are auto-regenerated whenever you use `make:` commands.

### How It Works

When you run any `make:` command (e.g., `make:model User`), Honorel will:

1. Create the new file (e.g., `src/models/User.ts`)
2. Automatically regenerate `index.ts` in that directory with all exports

### Example Generated Index

```typescript
/**
 * Auto-generated index file for models
 * DO NOT EDIT MANUALLY - This file is automatically regenerated
 *
 * Regenerate by running: bun hon make:model <name>
 */

export { Account } from "./Account";
export { BankAccount } from "./BankAccount";
export { User } from "./User";
// ... all other models
```

### Deleting Files

If you delete a model/migration/seeder/factory file manually, run `regenerate:indexes` to update the index:

```bash
rm src/models/OldModel.ts
bun hon regenerate:indexes
```

---

## regenerate:indexes

Regenerate all index.ts files to sync with actual files in directories:

```bash
bun hon regenerate:indexes
```

Output:

```
Regenerating index files...

✅ All index files regenerated:
   - src/models/index.ts
   - src/database/migrations/index.ts
   - src/database/seeders/index.ts
   - src/database/factories/index.ts
```

This is useful when:

- You delete files manually
- You rename files
- Index files get out of sync

---

## Make Commands

### make:model

```bash
bun hon make:model User
```

Creates `src/models/User.ts` and regenerates `src/models/index.ts`:

```typescript
import { BaseModel } from "honorel";
import { users } from "../database/schema";
import { db } from "../database";

export class User extends BaseModel {
  protected static table = users;
  protected static db = db;
  protected static primaryKey = "id";
  protected static timestamps = true;

  protected static defaults = {};
  protected static casts = {};
  protected static nullable = [];

  // ============================================
  // RELATIONSHIPS
  // ============================================

  // Example:
  // static get posts() {
  //     const { Post } = require('./Post');
  //     return User.hasMany(Post, 'userId');
  // }
}
```

### make:service

```bash
bun hon make:service User
```

Creates `src/services/UserService.ts` with CRUD methods.

### make:route

```bash
bun hon make:route users
```

Creates `src/routes/users.ts` with full CRUD endpoints.

### make:migration

```bash
bun hon make:migration create_users_table
```

Creates `database/migrations/2026_01_14_123456_create_users_table.ts` and regenerates `index.ts`:

```typescript
import { Migration, Schema } from "honorel";

export default class CreateUsersTable extends Migration {
  async up(): Promise<void> {
    await this.createTable("users", (table) => {
      table.id();
      table.string("name");
      table.timestamps();
    });
  }

  async down(): Promise<void> {
    await this.dropTable("users");
  }
}
```

### make:seeder

```bash
bun hon make:seeder UserSeeder
```

Creates `database/seeders/UserSeeder.ts` and regenerates `index.ts`.

### make:factory

```bash
bun hon make:factory UserFactory
```

Creates `database/factories/UserFactory.ts` and regenerates `index.ts`.

---

## Migration Commands

### migrate

Run all pending migrations:

```bash
bun hon migrate
```

### migrate:rollback

Rollback the last batch of migrations:

```bash
bun hon migrate:rollback
```

### migrate:status

Show which migrations have been run:

```bash
bun hon migrate:status
```

Output:

```
Ran? | Migration                              | Batch
Yes  | 2026_01_14_000000_create_users_table   | 1
No   | 2026_01_14_120000_add_role_to_users    | -
```

### migrate:fresh

Drop all tables and re-run all migrations:

```bash
bun hon migrate:fresh --force
```

> ⚠️ Requires `--force` flag to confirm destructive action.

---

## Database Seeding

### db:seed

Run the main DatabaseSeeder:

```bash
bun hon db:seed
```

Run a specific seeder:

```bash
bun hon db:seed --class=UserSeeder
```

---

## Creating Custom Commands

Extend the `Command` class:

```typescript
import { Command } from "honorel";

export class MyCommand extends Command {
  signature = "my:command {name}";
  description = "My custom command";

  async handle(args: string[], options: Record<string, any>): Promise<void> {
    const name = args[0];

    this.info(`Hello, ${name}!`);
    this.warn("This is a warning");
    this.error("This is an error");
    this.line("Regular output");

    this.table(
      ["Name", "Value"],
      [
        ["foo", "bar"],
        ["baz", "qux"],
      ]
    );
  }
}
```

Register in `hon.ts`:

```typescript
import { cli, RegenerateIndexesCommand } from "honorel";
import { MyCommand } from "./commands/MyCommand";

cli.register(new MyCommand());

// Run and exit properly
(async () => {
  await cli.run(process.argv.slice(2));
  process.exit(0);
})();
```

---

## Migration Schema Builder

Available column types:

```typescript
await this.createTable("users", (table) => {
  // Primary keys
  table.id(); // TEXT PRIMARY KEY
  table.uuid(); // UUID with default

  // Strings
  table.string("name"); // VARCHAR(255)
  table.string("code", 50); // VARCHAR(50)
  table.text("bio"); // TEXT

  // Numbers
  table.integer("age"); // INTEGER
  table.bigInteger("views"); // BIGINT
  table.float("rating"); // REAL
  table.double("price"); // DOUBLE PRECISION
  table.decimal("amount", 8, 2); // DECIMAL(8,2)

  // Boolean
  table.boolean("active"); // BOOLEAN

  // Dates
  table.date("birth_date"); // DATE
  table.timestamp("published"); // TIMESTAMP
  table.timestamps(); // created_at, updated_at

  // JSON
  table.json("settings"); // JSONB

  // Foreign keys
  table.foreignId("user_id").references("users", "id");
});
```

Column modifiers:

```typescript
table
  .string("email")
  .notNullable()
  .unique()
  .defaultValue("default@example.com");

table.string("nickname").nullable();
```
