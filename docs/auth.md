# Authentication

Honorel provides a robust authentication system with a database-agnostic design, similar to Laravel. It includes a pre-built adapter for Drizzle ORM.

## Setup

First, configure the Auth module with an adapter (usually in your main app file):

```typescript
import { Auth, DrizzleAuthAdapter } from 'honorel';
import { db } from './db'; // Your Drizzle instance

Auth.configure({
    adapter: new DrizzleAuthAdapter(db)
});
```

## Auth Facade

The `Auth` facade provides a simple API for managing authentication:

```typescript
import { Auth } from 'honorel';

// Register
const { user, token } = await Auth.register('user@example.com', 'password');

// Login
const { user, token } = await Auth.login('user@example.com', 'password');

// Get User from Session Token
const user = await Auth.validateSession(token);

// Logout
await Auth.logout(token);

// API Tokens
const { plainTextToken } = await Auth.createApiToken(user.id, 'My Token');
```

## Drizzle Adapter

The `DrizzleAuthAdapter` expects a Drizzle instance and assumes you have the necessary tables created.

### Schema
You can use the provided schema helper or define your own tables:

```typescript
// schema.ts
import { createAuthTables } from 'honorel/auth/adapters/drizzle/schema';

// Creates 'users', 'sessions', 'api_tokens', etc.
export const authTables = createAuthTables();
export const { users, sessions } = authTables;
```

### Configuration
You can customize table names if needed:

```typescript
new DrizzleAuthAdapter(db, {
    usersTable: 'my_users',
    sessionsTable: 'user_sessions',
    // ...
})
```

## Extending
You can extend the `AuthManager` class to add custom logic:

```typescript
import { AuthManager } from 'honorel';

class MyAuth extends AuthManager {
    async customLogin(email, code) {
        // ... custom logic
    }
}

export const auth = new MyAuth();
auth.configure({ adapter: ... });
```

## Endpoints (Optional)
Honorel provides ready-to-use routes if you prefer: `app.route('/api/auth', authRoutes);`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/register` | Create account |
| POST | `/login` | Login |
| POST | `/logout` | Logout |
| GET | `/me` | Current user |
| POST | `/forgot-password` | Request reset |
| POST | `/reset-password` | Reset password |
| GET | `/verify-email/:email/:token` | Verify email |
| POST | `/email/resend` | Resend verification |
| GET | `/tokens` | List API tokens |
| POST | `/tokens` | Create token |
| DELETE | `/tokens/:id` | Revoke token |

## Middleware

```typescript
import { auth, optionalAuth, requireAbility, requireVerifiedEmail } from 'honorel';

// Require authentication
app.get('/api/profile', auth, (c) => {
    const user = c.get('user');
    return c.json(user);
});
```
