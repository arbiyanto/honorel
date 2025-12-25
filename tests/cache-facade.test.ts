import { describe, test, expect, beforeEach } from 'bun:test';
import { cache, setCacheDriver } from '../src/cache';
import { MemoryDriver } from '../src/cache/drivers/MemoryDriver';

describe('Cache Facade', () => {
    beforeEach(() => {
        // Reset to fresh memory driver for each test
        setCacheDriver(new MemoryDriver());
    });

    test('get and set through facade', async () => {
        await cache.set('key', { value: 'test' });
        const result = await cache.get('key');
        expect(result).toEqual({ value: 'test' });
    });

    test('delete through facade', async () => {
        await cache.set('to-delete', 'value');
        const deleted = await cache.delete('to-delete');
        expect(deleted).toBe(true);
        expect(await cache.get('to-delete')).toBeNull();
    });

    test('has through facade', async () => {
        await cache.set('exists', 'value');
        expect(await cache.has('exists')).toBe(true);
        expect(await cache.has('not-exists')).toBe(false);
    });

    test('flush through facade', async () => {
        await cache.set('a', 1);
        await cache.set('b', 2);
        await cache.flush();
        expect(await cache.get('a')).toBeNull();
        expect(await cache.get('b')).toBeNull();
    });

    test('remember returns cached value on second call', async () => {
        let callCount = 0;
        const getValue = async () => {
            callCount++;
            return { computed: true };
        };

        const result1 = await cache.remember('computed-key', 3600, getValue);
        const result2 = await cache.remember('computed-key', 3600, getValue);

        expect(result1).toEqual({ computed: true });
        expect(result2).toEqual({ computed: true });
        expect(callCount).toBe(1); // Callback only called once
    });

    test('rememberForever caches without expiration', async () => {
        let callCount = 0;
        const getValue = async () => {
            callCount++;
            return 'permanent';
        };

        const result1 = await cache.rememberForever('permanent-key', getValue);
        const result2 = await cache.rememberForever('permanent-key', getValue);

        expect(result1).toBe('permanent');
        expect(result2).toBe('permanent');
        expect(callCount).toBe(1);
    });
});
