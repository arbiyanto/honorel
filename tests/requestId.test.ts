import { describe, test, expect } from 'bun:test';
import { Hono } from 'hono';
import { requestId } from '../src/middleware/requestId';

function createApp() {
    const app = new Hono();
    app.use('/*', requestId);
    app.get('/test', (c) => c.json({ requestId: c.get('requestId') }));
    return app;
}

describe('requestId middleware', () => {
    test('generates a request ID when none is provided', async () => {
        const app = createApp();
        const res = await app.request('/test');
        const json = await res.json() as any;
        expect(json.requestId).toBeTruthy();
        expect(typeof json.requestId).toBe('string');
        expect(json.requestId.length).toBeGreaterThan(5);
    });

    test('sets X-Request-ID response header', async () => {
        const app = createApp();
        const res = await app.request('/test');
        const header = res.headers.get('X-Request-ID');
        expect(header).toBeTruthy();
        const json = await res.json() as any;
        expect(header).toBe(json.requestId);
    });

    test('uses existing X-Request-ID from request headers', async () => {
        const app = createApp();
        const customId = 'my-custom-request-id-12345';
        const req = new Request('http://localhost/test', {
            headers: { 'X-Request-ID': customId },
        });
        const res = await app.request(req);
        const json = await res.json() as any;
        expect(json.requestId).toBe(customId);
        expect(res.headers.get('X-Request-ID')).toBe(customId);
    });

    test('generates unique IDs for different requests', async () => {
        const app = createApp();
        const ids = new Set<string>();
        for (let i = 0; i < 20; i++) {
            const res = await app.request('/test');
            const json = await res.json() as any;
            ids.add(json.requestId);
        }
        expect(ids.size).toBe(20);
    });
});
