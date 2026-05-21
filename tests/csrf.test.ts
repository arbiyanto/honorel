import { describe, test, expect } from 'bun:test';
import { Hono } from 'hono';
import { csrf, getCsrfTokenHandler } from '../src/middleware/csrf';

describe('CSRF Middleware', () => {
    const createApp = () => {
        const app = new Hono();

        // Error handler for HTTPException
        app.onError((err, c) => {
            if ('status' in err) {
                return c.json({ error: err.message }, (err as any).status);
            }
            return c.json({ error: 'Internal error' }, 500);
        });

        app.use('*', csrf);
        app.get('/csrf-token', getCsrfTokenHandler);
        app.post('/protected', (c) => c.json({ success: true }));
        app.get('/safe', (c) => c.json({ safe: true }));
        return app;
    };

    test('GET requests pass without CSRF token', async () => {
        const app = createApp();
        const res = await app.request('/safe');
        expect(res.status).toBe(200);
    });

    test('GET requests set CSRF cookie if not present', async () => {
        const app = createApp();
        const res = await app.request('/safe');
        expect(res.status).toBe(200);

        const cookie = res.headers.get('set-cookie');
        expect(cookie).toContain('csrf_token=');
    });

    test('getCsrfTokenHandler returns token', async () => {
        const app = createApp();
        const res = await app.request('/csrf-token');
        expect(res.status).toBe(200);

        const json = await res.json();
        expect(json.csrfToken).toBeDefined();
        expect(typeof json.csrfToken).toBe('string');
        expect(json.csrfToken.length).toBeGreaterThan(0);
    });

    test('POST without CSRF token returns 419', async () => {
        const app = createApp();
        const res = await app.request('/protected', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: 'test' }),
        });
        expect(res.status).toBe(419);

        const json = await res.json();
        expect(json.error).toContain('expired or missing');
    });

    test('POST with valid CSRF token passes', async () => {
        const app = createApp();

        // First get the token
        const tokenRes = await app.request('/csrf-token');
        const { csrfToken } = await tokenRes.json();

        // Then make POST with token in both header and cookie
        const res = await app.request('/protected', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                'Cookie': `csrf_token=${csrfToken}`,
            },
            body: JSON.stringify({ data: 'test' }),
        });
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.success).toBe(true);
    });

    test('POST with mismatched tokens returns 403', async () => {
        const app = createApp();

        const res = await app.request('/protected', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': 'token-from-header',
                'Cookie': 'csrf_token=different-token',
            },
            body: JSON.stringify({ data: 'test' }),
        });
        expect(res.status).toBe(403);
    });

    test('POST with Bearer token skips CSRF check', async () => {
        const app = createApp();
        const res = await app.request('/protected', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer some-api-token',
            },
            body: JSON.stringify({ data: 'test' }),
        });
        expect(res.status).toBe(200);
    });

    test('POST slides CSRF token expiry on successful validation', async () => {
        const app = createApp();

        // Get initial token
        const tokenRes = await app.request('/csrf-token');
        const { csrfToken } = await tokenRes.json();

        // Make POST with valid token
        const res = await app.request('/protected', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                'Cookie': `csrf_token=${csrfToken}`,
            },
            body: JSON.stringify({ data: 'test' }),
        });
        expect(res.status).toBe(200);

        // Check that the same token was rewritten (sliding expiry)
        const setCookie = res.headers.get('set-cookie');
        expect(setCookie).toContain('csrf_token=');
        expect(setCookie).toContain(csrfToken); // Same token, refreshed maxAge
    });

    test('POST returns 419 when token is missing', async () => {
        const app = createApp();

        const res = await app.request('/protected', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: 'test' }),
        });
        expect(res.status).toBe(419);

        const json = await res.json();
        expect(json.error).toContain('expired or missing');
    });
});
