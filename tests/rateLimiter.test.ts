import { describe, test, expect, beforeEach } from 'bun:test';
import { Hono } from 'hono';
import { rateLimiter, clearRateLimitStore, standardRateLimiter, strictRateLimiter, authRateLimiter, aiRateLimiter } from '../src/middleware/rateLimiter';

function createApp(middleware: any) {
    const app = new Hono();
    app.use('/*', middleware);
    app.get('/test', (c) => c.json({ ok: true }));
    return app;
}

describe('rateLimiter middleware', () => {
    beforeEach(() => {
        clearRateLimitStore();
    });

    test('allows requests within limit', async () => {
        const app = createApp(rateLimiter({ windowMs: 60000, maxRequests: 5 }));
        const res = await app.request('/test');
        expect(res.status).toBe(200);
        expect(res.headers.get('X-RateLimit-Limit')).toBe('5');
        expect(res.headers.get('X-RateLimit-Remaining')).toBe('4');
    });

    test('blocks requests exceeding limit with 429', async () => {
        const app = createApp(rateLimiter({ windowMs: 60000, maxRequests: 3 }));
        // Use 3 allowed requests
        for (let i = 0; i < 3; i++) {
            await app.request('/test');
        }
        // 4th request should be blocked
        const res = await app.request('/test');
        expect(res.status).toBe(429);
        expect(res.headers.get('Retry-After')).toBeTruthy();
    });

    test('sets rate limit headers on every response', async () => {
        const app = createApp(rateLimiter({ windowMs: 60000, maxRequests: 10 }));
        const res = await app.request('/test');
        expect(res.headers.get('X-RateLimit-Limit')).toBe('10');
        expect(res.headers.get('X-RateLimit-Remaining')).toBe('9');
        expect(res.headers.get('X-RateLimit-Reset')).toBeTruthy();
    });

    test('remaining count decreases with each request', async () => {
        const app = createApp(rateLimiter({ windowMs: 60000, maxRequests: 5 }));
        const res1 = await app.request('/test');
        expect(res1.headers.get('X-RateLimit-Remaining')).toBe('4');
        const res2 = await app.request('/test');
        expect(res2.headers.get('X-RateLimit-Remaining')).toBe('3');
        const res3 = await app.request('/test');
        expect(res3.headers.get('X-RateLimit-Remaining')).toBe('2');
    });

    test('custom keyGenerator differentiates clients', async () => {
        const app = createApp(rateLimiter({
            windowMs: 60000,
            maxRequests: 2,
            keyGenerator: (c) => c.req.header('X-User-Id') || 'anonymous',
        }));

        // User A uses 2 requests
        const reqA = new Request('http://localhost/test', { headers: { 'X-User-Id': 'userA' } });
        await app.request(reqA);
        await app.request(reqA);
        const blockedA = await app.request(reqA);
        expect(blockedA.status).toBe(429);

        // User B should still be allowed
        const reqB = new Request('http://localhost/test', { headers: { 'X-User-Id': 'userB' } });
        const resB = await app.request(reqB);
        expect(resB.status).toBe(200);
    });

    test('uses X-Forwarded-For header for IP detection', async () => {
        const app = createApp(rateLimiter({ windowMs: 60000, maxRequests: 2 }));
        const req1 = new Request('http://localhost/test', { headers: { 'X-Forwarded-For': '1.2.3.4' } });
        const req2 = new Request('http://localhost/test', { headers: { 'X-Forwarded-For': '5.6.7.8' } });

        // Both IPs should have independent limits
        await app.request(req1);
        await app.request(req1);
        const blocked = await app.request(req1);
        expect(blocked.status).toBe(429);

        const allowed = await app.request(req2);
        expect(allowed.status).toBe(200);
    });

    test('clearRateLimitStore resets all limits', async () => {
        const app = createApp(rateLimiter({ windowMs: 60000, maxRequests: 1 }));
        await app.request('/test');
        const blocked = await app.request('/test');
        expect(blocked.status).toBe(429);

        clearRateLimitStore();
        const after = await app.request('/test');
        expect(after.status).toBe(200);
    });
});

describe('pre-configured rate limiters', () => {
    beforeEach(() => {
        clearRateLimitStore();
    });

    test('standardRateLimiter allows up to 100 requests', async () => {
        const app = createApp(standardRateLimiter);
        const res = await app.request('/test');
        expect(res.status).toBe(200);
        expect(res.headers.get('X-RateLimit-Limit')).toBe('100');
    });

    test('strictRateLimiter allows up to 10 requests', async () => {
        const app = createApp(strictRateLimiter);
        const res = await app.request('/test');
        expect(res.status).toBe(200);
        expect(res.headers.get('X-RateLimit-Limit')).toBe('10');
    });

    test('authRateLimiter allows up to 5 requests', async () => {
        const app = createApp(authRateLimiter);
        const res = await app.request('/test');
        expect(res.status).toBe(200);
        expect(res.headers.get('X-RateLimit-Limit')).toBe('5');
    });

    test('aiRateLimiter allows up to 20 requests', async () => {
        const app = createApp(aiRateLimiter);
        const res = await app.request('/test');
        expect(res.status).toBe(200);
        expect(res.headers.get('X-RateLimit-Limit')).toBe('20');
    });
});
