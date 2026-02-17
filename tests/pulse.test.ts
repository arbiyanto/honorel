import { describe, test, expect, beforeEach } from 'bun:test';
import { PulseManager } from '../src/pulse/PulseManager';
import { MemoryPulseStorage } from '../src/pulse/storage/MemoryPulseStorage';
import type { PulseRequest } from '../src/pulse';

function createRequest(overrides: Partial<PulseRequest> = {}): PulseRequest {
    return {
        id: crypto.randomUUID(),
        method: 'GET',
        path: '/api/test',
        duration: 100,
        statusCode: 200,
        timestamp: Date.now(),
        ...overrides,
    };
}

describe('MemoryPulseStorage', () => {
    let storage: MemoryPulseStorage;

    beforeEach(() => {
        storage = new MemoryPulseStorage();
    });

    test('records and retrieves requests', async () => {
        await storage.recordRequest(createRequest());
        await storage.recordRequest(createRequest());
        const stats = await storage.getStats();
        expect(stats.requests.total).toBe(2);
    });

    test('records slow routes', async () => {
        const slowReq = createRequest({ duration: 2000 });
        await storage.recordSlowRoute(slowReq);
        const stats = await storage.getStats();
        expect(stats.requests.slow).toBe(1);
        expect(stats.slowRoutes[0].duration).toBe(2000);
    });

    test('records exceptions with deduplication', async () => {
        await storage.recordException({
            message: 'Test error',
            stack: 'Error: Test error\n    at test.ts:1',
            location: 'at test.ts:1',
        });
        await storage.recordException({
            message: 'Test error',
            stack: 'Error: Test error\n    at test.ts:1',
            location: 'at test.ts:1',
        });
        const stats = await storage.getStats();
        expect(stats.exceptions.length).toBe(1);
        expect(stats.exceptions[0].count).toBe(2);
    });

    test('records different exceptions separately', async () => {
        await storage.recordException({
            message: 'Error A',
            stack: 'stack A',
            location: 'file-a.ts:1',
        });
        await storage.recordException({
            message: 'Error B',
            stack: 'stack B',
            location: 'file-b.ts:2',
        });
        const stats = await storage.getStats();
        expect(stats.exceptions.length).toBe(2);
    });

    test('records system stats', async () => {
        await storage.recordSystemStats({
            cpu: 45,
            memory: { used: 256, total: 1024, percentage: 25 },
            timestamp: Date.now(),
        });
        const stats = await storage.getStats();
        expect(stats.system.length).toBe(1);
        expect(stats.system[0].cpu).toBe(45);
    });

    test('enforces request limit (1000)', async () => {
        for (let i = 0; i < 1010; i++) {
            await storage.recordRequest(createRequest());
        }
        const stats = await storage.getStats();
        expect(stats.requests.total).toBe(1000);
    });

    test('trim is a no-op (trimming on insert)', async () => {
        await storage.recordRequest(createRequest());
        await storage.trim();
        const stats = await storage.getStats();
        expect(stats.requests.total).toBe(1);
    });
});

describe('PulseManager', () => {
    let pulse: PulseManager;
    let storage: MemoryPulseStorage;

    beforeEach(() => {
        pulse = new PulseManager();
        storage = new MemoryPulseStorage();
    });

    test('is disabled by default', () => {
        expect(pulse.isEnabled()).toBe(false);
    });

    test('configure enables pulse', () => {
        pulse.configure({ enabled: true, storage });
        expect(pulse.isEnabled()).toBe(true);
    });

    test('configure sets storage', () => {
        pulse.configure({ enabled: true, storage });
        expect(pulse.storage()).toBe(storage);
    });

    test('getConfig returns full configuration', () => {
        pulse.configure({ enabled: true, path: '/monitoring', storage });
        const config = pulse.getConfig();
        expect(config.enabled).toBe(true);
        expect(config.path).toBe('/monitoring');
        expect(config.recorders.requests).toBe(true);
    });

    test('recordRequest does nothing when disabled', async () => {
        pulse.configure({ enabled: false, storage });
        await pulse.recordRequest(createRequest());
        const stats = await storage.getStats();
        expect(stats.requests.total).toBe(0);
    });

    test('recordRequest records when enabled', async () => {
        pulse.configure({ enabled: true, storage });
        await pulse.recordRequest(createRequest());
        const stats = await storage.getStats();
        expect(stats.requests.total).toBe(1);
    });

    test('recordRequest auto-detects slow routes', async () => {
        pulse.configure({
            enabled: true,
            storage,
            thresholds: { slowRoute: 500 },
        });
        await pulse.recordRequest(createRequest({ duration: 600 }));
        const stats = await storage.getStats();
        expect(stats.requests.slow).toBe(1);
    });

    test('recordRequest does not flag fast routes as slow', async () => {
        pulse.configure({
            enabled: true,
            storage,
            thresholds: { slowRoute: 1000 },
        });
        await pulse.recordRequest(createRequest({ duration: 100 }));
        const stats = await storage.getStats();
        expect(stats.requests.slow).toBe(0);
    });

    test('recordException does nothing when disabled', async () => {
        pulse.configure({ enabled: false, storage });
        await pulse.recordException(new Error('test'));
        const stats = await storage.getStats();
        expect(stats.exceptions.length).toBe(0);
    });

    test('recordException records when enabled', async () => {
        pulse.configure({ enabled: true, storage });
        await pulse.recordException(new Error('Something broke'));
        const stats = await storage.getStats();
        expect(stats.exceptions.length).toBe(1);
        expect(stats.exceptions[0].message).toBe('Something broke');
    });

    test('recordException includes request context', async () => {
        pulse.configure({ enabled: true, storage });
        const request = createRequest({ method: 'POST', path: '/api/users' });
        await pulse.recordException(new Error('DB error'), request);
        const stats = await storage.getStats();
        expect(stats.exceptions[0].request?.method).toBe('POST');
        expect(stats.exceptions[0].request?.path).toBe('/api/users');
    });

    test('configure merges recorders settings', () => {
        pulse.configure({ enabled: true, storage, recorders: { requests: false, exceptions: true, system: true } });
        const config = pulse.getConfig();
        expect(config.recorders.requests).toBe(false);
        expect(config.recorders.exceptions).toBe(true);
    });

    test('recordRequest skips when requests recorder disabled', async () => {
        pulse.configure({
            enabled: true,
            storage,
            recorders: { requests: false, exceptions: true, system: true },
        });
        await pulse.recordRequest(createRequest());
        const stats = await storage.getStats();
        expect(stats.requests.total).toBe(0);
    });
});
