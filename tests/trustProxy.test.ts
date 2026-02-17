import { describe, test, expect } from 'bun:test';
import { Hono } from 'hono';
import { trustProxy, trustLocalProxy, trustAllProxies } from '../src/middleware/trustProxy';

function createApp(middleware: any) {
    const app = new Hono();
    app.use('/*', middleware);
    app.get('/test', (c) => c.json({
        clientIP: c.get('clientIP'),
        protocol: c.get('protocol'),
        secure: c.get('secure'),
    }));
    return app;
}

describe('trustProxy middleware', () => {
    test('sets context variables (clientIP, protocol, secure)', async () => {
        const app = createApp(trustProxy());
        const res = await app.request('/test');
        const json = await res.json() as any;
        expect(json).toHaveProperty('clientIP');
        expect(json).toHaveProperty('protocol');
        expect(json).toHaveProperty('secure');
    });

    test('defaults to http protocol when no proxy headers', async () => {
        const app = createApp(trustProxy());
        const res = await app.request('http://localhost/test');
        const json = await res.json() as any;
        expect(json.protocol).toBe('http');
        expect(json.secure).toBe(false);
    });

    test('reads X-Forwarded-For from trusted proxy', async () => {
        const app = createApp(trustProxy({ trustedProxies: ['*'] }));
        const req = new Request('http://localhost/test', {
            headers: { 'X-Forwarded-For': '203.0.113.50, 10.0.0.1' },
        });
        const res = await app.request(req);
        const json = await res.json() as any;
        expect(json.clientIP).toBe('203.0.113.50');
    });

    test('reads X-Forwarded-Proto from trusted proxy', async () => {
        const app = createApp(trustProxy({ trustedProxies: ['*'] }));
        const req = new Request('http://localhost/test', {
            headers: { 'X-Forwarded-Proto': 'https' },
        });
        const res = await app.request(req);
        const json = await res.json() as any;
        expect(json.protocol).toBe('https');
        expect(json.secure).toBe(true);
    });

    test('reads X-Real-IP when X-Forwarded-For is absent', async () => {
        const app = createApp(trustProxy({ trustedProxies: ['*'] }));
        const req = new Request('http://localhost/test', {
            headers: { 'X-Real-IP': '198.51.100.1' },
        });
        const res = await app.request(req);
        const json = await res.json() as any;
        expect(json.clientIP).toBe('198.51.100.1');
    });

    test('proxyCount selects correct IP from chain', async () => {
        const app = createApp(trustProxy({ trustedProxies: ['*'], proxyCount: 2 }));
        const req = new Request('http://localhost/test', {
            headers: { 'X-Forwarded-For': '203.0.113.50, 10.0.0.1, 172.16.0.1' },
        });
        const res = await app.request(req);
        const json = await res.json() as any;
        // With 3 IPs and proxyCount=2, index = max(0, 3-2) = 1
        expect(json.clientIP).toBe('10.0.0.1');
    });
});

describe('pre-configured trust proxy presets', () => {
    test('trustLocalProxy trusts loopback addresses', async () => {
        const app = createApp(trustLocalProxy);
        const res = await app.request('/test');
        expect(res.status).toBe(200);
    });

    test('trustAllProxies trusts all proxies', async () => {
        const app = createApp(trustAllProxies);
        const req = new Request('http://localhost/test', {
            headers: {
                'X-Forwarded-For': '8.8.8.8',
                'X-Forwarded-Proto': 'https',
            },
        });
        const res = await app.request(req);
        const json = await res.json() as any;
        expect(json.clientIP).toBe('8.8.8.8');
        expect(json.protocol).toBe('https');
        expect(json.secure).toBe(true);
    });

    test('trustSingleProxy with proxyCount=1 selects last IP', async () => {
        // trustSingleProxy uses proxyCount=1 but doesn't trust 'unknown' IP in test env
        // Test proxyCount logic with a trusted proxy instead
        const app = createApp(trustProxy({ trustedProxies: ['*'], proxyCount: 1 }));
        const req = new Request('http://localhost/test', {
            headers: { 'X-Forwarded-For': '1.1.1.1, 2.2.2.2' },
        });
        const res = await app.request(req);
        const json = await res.json() as any;
        // proxyCount=1, index = max(0, 2-1) = 1
        expect(json.clientIP).toBe('2.2.2.2');
    });
});
