# Socialite - OAuth Authentication

Honorel Socialite provides Laravel-like OAuth authentication for multiple providers.

## Supported Providers
- **Google**
- **Apple** (Sign in with Apple)
- **Instagram**
- **Naver**
- **TikTok**
- **Kakao**
- **LINE**
- **WeChat**

## Configuration

```typescript
import { Socialite } from 'honorel/socialite';

Socialite.configure({
    providers: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            redirectUrl: 'http://localhost:3000/auth/google/callback',
        },
        kakao: {
            clientId: process.env.KAKAO_CLIENT_ID!,
            clientSecret: process.env.KAKAO_CLIENT_SECRET!,
            redirectUrl: 'http://localhost:3000/auth/kakao/callback',
        },
        // ... other providers
    }
});
```

## Usage

### Redirect to Provider

```typescript
import { Hono } from 'hono';
import { Socialite } from 'honorel/socialite';

const app = new Hono();

app.get('/auth/google', (c) => {
    const url = Socialite.driver('google').redirect();
    return c.redirect(url);
});
```

### Handle Callback

```typescript
app.get('/auth/google/callback', async (c) => {
    const code = c.req.query('code');
    if (!code) return c.text('Missing code', 400);

    const googleUser = await Socialite.driver('google').user(code);

    // Create or update user in your database
    const user = await db.upsertUser({
        email: googleUser.email,
        name: googleUser.name,
        avatar: googleUser.avatar,
        googleId: googleUser.id,
    });

    // Login the user
    const { token } = await Auth.createSession(user.id);

    return c.redirect('/dashboard');
});
```

## SocialiteUser Properties

```typescript
interface SocialiteUser {
    id: string;            // Provider's user ID
    nickname: string | null;
    name: string | null;
    email: string | null;
    avatar: string | null;
    token: string;         // Access token
    refreshToken: string | null;
    expiresIn: number | null;
    raw: Record<string, unknown>; // Raw provider response
}
```

## Scopes

```typescript
Socialite.driver('google')
    .scopes(['email', 'profile', 'openid'])
    .redirect();
```

## Stateless Mode

For API-only authentication without session state:

```typescript
const user = await Socialite.driver('google').stateless().user(code);
```

## Apple Sign In

Apple requires additional configuration:

```typescript
Socialite.configure({
    providers: {
        apple: {
            clientId: process.env.APPLE_CLIENT_ID!,      // Services ID
            clientSecret: '',                            // Not used directly
            redirectUrl: 'https://yourapp.com/auth/apple/callback',
            teamId: process.env.APPLE_TEAM_ID!,
            keyId: process.env.APPLE_KEY_ID!,
            privateKey: process.env.APPLE_PRIVATE_KEY!,  // Contents of .p8 file
        }
    }
});
```

## Environment Variables

```env
# Google
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Apple
APPLE_CLIENT_ID=
APPLE_TEAM_ID=
APPLE_KEY_ID=
APPLE_PRIVATE_KEY=

# Kakao
KAKAO_CLIENT_ID=
KAKAO_CLIENT_SECRET=

# LINE
LINE_CLIENT_ID=
LINE_CLIENT_SECRET=

# TikTok
TIKTOK_CLIENT_KEY=
TIKTOK_CLIENT_SECRET=

# Naver
NAVER_CLIENT_ID=
NAVER_CLIENT_SECRET=

# WeChat
WECHAT_APP_ID=
WECHAT_APP_SECRET=

# Instagram
INSTAGRAM_CLIENT_ID=
INSTAGRAM_CLIENT_SECRET=
```
