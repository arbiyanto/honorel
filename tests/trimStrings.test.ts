import { describe, test, expect } from 'bun:test';
import { Hono } from 'hono';
import { trimStringsMiddleware, getNormalizedBody } from '../src/middleware/trimStrings';

function createApp() {
    const app = new Hono();
    app.use('/*', trimStringsMiddleware);
    app.post('/test', (c) => {
        const body = getNormalizedBody(c);
        return c.json({ body });
    });
    app.get('/test', (c) => c.json({ ok: true }));
    return app;
}

describe('trimStringsMiddleware', () => {
    test('trims whitespace from string values in JSON body', async () => {
        const app = createApp();
        const res = await app.request('/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: '  hello  ', email: '  test@example.com  ' }),
        });
        const json = await res.json() as any;
        expect(json.body.name).toBe('hello');
        expect(json.body.email).toBe('test@example.com');
    });

    test('trims nested object values recursively', async () => {
        const app = createApp();
        const res = await app.request('/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user: { name: '  John  ', address: { city: '  NYC  ' } },
            }),
        });
        const json = await res.json() as any;
        expect(json.body.user.name).toBe('John');
        expect(json.body.user.address.city).toBe('NYC');
    });

    test('trims string values inside arrays', async () => {
        const app = createApp();
        const res = await app.request('/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tags: ['  hello  ', '  world  '] }),
        });
        const json = await res.json() as any;
        expect(json.body.tags).toEqual(['hello', 'world']);
    });

    test('preserves non-string values', async () => {
        const app = createApp();
        const res = await app.request('/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ count: 42, active: true, data: null }),
        });
        const json = await res.json() as any;
        expect(json.body.count).toBe(42);
        expect(json.body.active).toBe(true);
        expect(json.body.data).toBeNull();
    });

    test('skips non-JSON content types', async () => {
        const app = createApp();
        const res = await app.request('/test', {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: '  hello  ',
        });
        const json = await res.json() as any;
        expect(json.body).toBeUndefined();
    });

    test('skips GET requests', async () => {
        const app = createApp();
        const res = await app.request('/test');
        expect(res.status).toBe(200);
    });

    test('handles PUT and PATCH methods', async () => {
        const app = new Hono();
        app.use('/*', trimStringsMiddleware);
        app.put('/test', (c) => c.json({ body: getNormalizedBody(c) }));
        app.patch('/test', (c) => c.json({ body: getNormalizedBody(c) }));

        const putRes = await app.request('/test', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: '  trimmed  ' }),
        });
        const putJson = await putRes.json() as any;
        expect(putJson.body.name).toBe('trimmed');

        const patchRes = await app.request('/test', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: '  also trimmed  ' }),
        });
        const patchJson = await patchRes.json() as any;
        expect(patchJson.body.name).toBe('also trimmed');
    });
});

describe('getNormalizedBody', () => {
    test('returns undefined when no body was normalized', async () => {
        const app = new Hono();
        app.use('/*', trimStringsMiddleware);
        app.get('/test', (c) => {
            const body = getNormalizedBody(c);
            return c.json({ body: body ?? null });
        });
        const res = await app.request('/test');
        const json = await res.json() as any;
        expect(json.body).toBeNull();
    });
});
