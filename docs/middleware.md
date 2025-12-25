# Middleware

## Available Middleware

### Request ID
```typescript
import { requestId } from './framework';
app.use('*', requestId);
// Access: c.get('requestId')
```

### Trusted Proxy
```typescript
import { trustLocalProxy, trustAllProxies, trustProxy } from './framework';

app.use('*', trustLocalProxy);  // Trust localhost
app.use('*', trustAllProxies);  // Trust all (behind CDN)
app.use('*', trustProxy({ proxyCount: 2 }));  // Trust 2 hops
// Access: c.get('clientIP'), c.get('secure')
```

### Structured Logging
```typescript
import { loggerMiddleware } from './framework';
app.use('*', loggerMiddleware);
// Access: c.get('logger').info('message', { data })
```

### CSRF Protection
```typescript
import { csrf, getCsrfTokenHandler } from './framework';
app.use('/api/*', csrf);
app.get('/api/csrf-token', getCsrfTokenHandler);
```

### Rate Limiting
```typescript
import { rateLimiter, standardRateLimiter, authRateLimiter } from './framework';

app.use('/api/*', standardRateLimiter);  // 100 req/min
app.use('/api/auth/*', authRateLimiter); // 5 req/15min

// Custom
app.use('/api/uploads', rateLimiter({ windowMs: 60000, maxRequests: 10 }));
```

### Input Normalization
```typescript
import { trimStringsMiddleware, getNormalizedBody } from './framework';
app.use('*', trimStringsMiddleware);

app.post('/api/users', (c) => {
    const body = getNormalizedBody(c); // Strings trimmed
});
```

## Recommended Order
```typescript
app.use('*', requestId);
app.use('*', trustLocalProxy);
app.use('*', loggerMiddleware);
app.use('*', cors());
app.use('*', errorHandler);
app.use('*', trimStringsMiddleware);
app.use('/api/*', standardRateLimiter);
```
