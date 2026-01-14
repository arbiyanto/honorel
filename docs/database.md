# Database (Eloquent-style ORM)

Honorel provides a Laravel-style Eloquent ORM layer on top of Drizzle. This includes:

- **BaseModel** - Core model class with CRUD and relationships
- **Factory** - Generate model instances for testing/seeding
- **Seeder** - Seed database with initial data

## Quick Start

```typescript
import { BaseModel, Factory, Seeder } from "honorel";
```

---

## BaseModel

Extend `BaseModel` to create an Eloquent-style model:

```typescript
import { BaseModel } from "honorel";
import { users } from "../db/schema";
import { db } from "../db";

export class User extends BaseModel {
  protected static table = users;
  protected static db = db;
  protected static primaryKey = "id";
  protected static timestamps = true;

  // Default values for new records
  protected static defaults = {
    isActive: true,
    role: "user",
  };

  // Type casting
  protected static casts = {
    settings: "json",
    createdAt: "date",
  };

  // Fields that can be null
  protected static nullable = ["bio", "avatarUrl"];
}
```

### CRUD Operations

```typescript
// Create
const user = await User.create({ name: "John", email: "john@example.com" });

// Read
const user = await User.find("user-123");
const users = await User.all();
const admins = await User.where({ role: "admin" });
const first = await User.first({ email: "john@example.com" });

// Update
const updated = await User.update("user-123", { name: "Jane" });

// Delete
await User.destroy("user-123");
await User.delete("user-123"); // Alias
```

### Advanced Queries

```typescript
// Find or throw error
const user = await User.findOrFail("user-123");
const admin = await User.firstOrFail({ role: "admin" });

// First or create
const user = await User.firstOrCreate(
  { email: "john@example.com" }, // Search criteria
  { name: "John", role: "user" } // Data if not found
);

// Update or create
const user = await User.updateOrCreate(
  { email: "john@example.com" }, // Search criteria
  { name: "John Updated" } // Data to update/create
);

// Count and exists
const count = await User.count({ role: "admin" });
const exists = await User.exists({ email: "john@example.com" });
```

### Relationships

Define relationships in your model:

```typescript
export class User extends BaseModel {
  // ... configuration

  // Has Many
  static get posts() {
    const { Post } = require("./Post");
    return User.hasMany(Post, "userId");
  }

  // Has One
  static get profile() {
    const { Profile } = require("./Profile");
    return User.hasOne(Profile, "userId");
  }
}

export class Post extends BaseModel {
  // Belongs To
  static get author() {
    const { User } = require("./User");
    return Post.belongsTo(User, "userId");
  }
}
```

Load relationships:

```typescript
// Load single relationship
const userWithPosts = await User.with(user, "posts");

// Load multiple relationships
const userFull = await User.withMany(user, ["posts", "profile"]);

// Find with relationship
const user = await User.findWith("user-123", "posts");
const user = await User.findWith("user-123", ["posts", "profile"]);

// Get all with relationship
const usersWithPosts = await User.allWith("posts");
```

### Type Casting

Supported cast types:

- `integer` / `int` - Round to integer
- `float` / `real` / `double` - Parse as float
- `string` - Convert to string
- `boolean` / `bool` - Convert to boolean
- `date` - Parse as Date object
- `json` - Parse JSON string

---

## Factory

Create factories for generating test/seed data:

```typescript
import { Factory } from "honorel";
import { users } from "../db/schema";
import { db } from "../db";

export class UserFactory extends Factory {
  protected static db = db;
  protected static table = users;

  definition() {
    return {
      id: this.uuid(),
      name: `User ${this.sequence}`,
      email: `user-${this.sequence}@example.com`,
      role: "user",
      createdAt: new Date(),
    };
  }

  // Custom state methods
  asAdmin() {
    return this.state((attrs) => ({ ...attrs, role: "admin" }));
  }

  inactive() {
    return this.state((attrs) => ({ ...attrs, isActive: false }));
  }
}
```

### Using Factories

```typescript
// Create and persist one record
const user = await new UserFactory().createOne();

// Create and persist multiple records
const users = await new UserFactory().count(5).create();

// With state transformation
const admin = await new UserFactory().asAdmin().createOne();

// With overrides
const user = await new UserFactory().createOne({
  name: "Custom Name",
  email: "custom@example.com",
});

// Make without persisting (just get attributes)
const attrs = new UserFactory().makeOne();
const attrsArray = new UserFactory().count(3).make();
```

### Factory Helpers

```typescript
class MyFactory extends Factory {
  definition() {
    return {
      id: this.uuid(), // Generate UUID
      num: this.randomNumber(1, 100), // Random number
      type: this.randomElement(["A", "B", "C"]), // Random from array
      active: this.randomBoolean(), // Random true/false
    };
  }
}
```

---

## Seeder

Create seeders to populate your database:

```typescript
import { Seeder } from "honorel";
import { users } from "../db/schema";

export class UserSeeder extends Seeder {
  async run(): Promise<void> {
    // Raw insert
    await this.insert(users, [
      { id: "user-1", name: "Admin", email: "admin@example.com" },
      { id: "user-2", name: "User", email: "user@example.com" },
    ]);

    this.log("Created 2 users");
  }
}
```

### Using Models in Seeder

```typescript
import { Seeder } from "honorel";
import { User, Post } from "../models";

export class UserSeeder extends Seeder {
  async run(): Promise<void> {
    // Create using Model
    const admin = await this.create(User, {
      name: "Admin",
      email: "admin@example.com",
    });

    // Create multiple
    await this.createMany(User, [
      { name: "John", email: "john@example.com" },
      { name: "Jane", email: "jane@example.com" },
    ]);

    // First or create
    await this.firstOrCreate(
      User,
      { email: "admin@example.com" },
      { name: "Admin" }
    );

    // Check if exists
    if (await this.exists(User, { email: "admin@example.com" })) {
      this.log("Admin already exists");
    }

    // Load relationships
    const userWithPosts = await this.with(User, admin, "posts");
  }
}
```

### DatabaseSeeder (Entry Point)

```typescript
import { Seeder } from "honorel";
import { UserSeeder } from "./UserSeeder";
import { PostSeeder } from "./PostSeeder";

export class DatabaseSeeder extends Seeder {
  async run(): Promise<void> {
    await this.call(UserSeeder);
    await this.call(PostSeeder);

    // Or call multiple
    await this.callMany([UserSeeder, PostSeeder]);
  }
}
```

### Running Seeders

Create a CLI script `seed.ts`:

```typescript
import { Seeder } from "honorel";
import { db } from "../db";
import { DatabaseSeeder } from "./seeders/DatabaseSeeder";

Seeder.setDb(db);

await DatabaseSeeder.run();
```

Run with:

```bash
bun run src/database/seed.ts
```

### Seeder Methods Reference

| Method                                 | Description                  |
| -------------------------------------- | ---------------------------- |
| `truncate(table)`                      | Clear all records from table |
| `insert(table, data)`                  | Raw insert into table        |
| `create(Model, data)`                  | Create via Model             |
| `createMany(Model, data[])`            | Create multiple via Model    |
| `update(Model, id, data)`              | Update via Model             |
| `destroy(Model, id)`                   | Delete via Model             |
| `all(Model)`                           | Get all records              |
| `find(Model, id)`                      | Find by ID                   |
| `first(Model, conditions)`             | Get first match              |
| `where(Model, conditions)`             | Get all matches              |
| `firstOrCreate(Model, search, data)`   | Find or create               |
| `updateOrCreate(Model, search, data)`  | Update or create             |
| `count(Model, conditions)`             | Count records                |
| `exists(Model, conditions)`            | Check if exists              |
| `with(Model, record, relation)`        | Load relationship            |
| `withMany(Model, record, relations[])` | Load multiple relations      |
| `allWith(Model, relation)`             | Get all with relation        |
| `log(message)`                         | Print log message            |
| `uuid()`                               | Generate UUID                |
| `sleep(ms)`                            | Sleep for milliseconds       |

---

## Full Example

```typescript
// models/User.ts
import { BaseModel } from "honorel";
import { users } from "../db/schema";
import { db } from "../db";

export class User extends BaseModel {
  protected static table = users;
  protected static db = db;

  static get posts() {
    const { Post } = require("./Post");
    return User.hasMany(Post, "userId");
  }
}

// factories/UserFactory.ts
import { Factory } from "honorel";
import { users } from "../db/schema";
import { db } from "../db";

export class UserFactory extends Factory {
  protected static db = db;
  protected static table = users;

  definition() {
    return {
      id: this.uuid(),
      name: `User ${this.sequence}`,
      email: `user-${this.sequence}@test.com`,
    };
  }
}

// seeders/UserSeeder.ts
import { Seeder } from "honorel";
import { UserFactory } from "../factories/UserFactory";

export class UserSeeder extends Seeder {
  async run(): Promise<void> {
    await new UserFactory().count(10).create();
    this.log("Created 10 users");
  }
}

// routes/users.ts
import { Hono } from "hono";
import { User } from "../models";

const app = new Hono();

app.get("/", async (c) => {
  const users = await User.all();
  return c.json(users);
});

app.get("/:id", async (c) => {
  const user = await User.findWith(c.req.param("id"), "posts");
  return c.json(user);
});

app.post("/", async (c) => {
  const user = await User.create(await c.req.json());
  return c.json(user, 201);
});

export default app;
```
