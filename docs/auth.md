# Authentication

## Features
- Cookie-based sessions
- Bearer API tokens (Sanctum-like)
- Password reset
- Email verification
- Personal team on registration

## Endpoints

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
import { auth, optionalAuth, requireAbility, requireVerifiedEmail } from './framework';

// Require authentication
app.get('/api/profile', auth, (c) => {
    const user = c.get('user');
    return c.json(user);
});

// Optional auth
app.get('/api/posts', optionalAuth, (c) => {
    const user = c.get('user'); // May be undefined
});

// Require specific ability
app.delete('/api/admin', auth, requireAbility('admin:delete'), (c) => {});

// Require verified email
app.post('/api/publish', auth, requireVerifiedEmail, (c) => {});
```

## API Tokens

```typescript
// Create token (from authenticated context)
const { plainTextToken } = await createApiToken(userId, 'CLI Token', ['read', 'write']);
// Returns: "tokenId|randomToken"

// Use token
curl -H "Authorization: Bearer tokenId|randomToken" /api/me
```
