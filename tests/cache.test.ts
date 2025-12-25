import { describe, test, expect, beforeEach } from 'bun:test';
import { MemoryDriver } from '../src/cache/drivers/MemoryDriver';

describe('MemoryDriver Cache', () => {
    let cache: MemoryDriver;

    beforeEach(() => {
        cache = new MemoryDriver();
    });

    test('get returns null for non-existent key', async () => {
        const result = await cache.get('non-existent');
        expect(result).toBeNull();
    });

    test('set and get stores and retrieves value', async () => {
        await cache.set('key', { foo: 'bar' });
        const result = await cache.get('key');
        expect(result).toEqual({ foo: 'bar' });
    });

    test('set with TTL expires value', async () => {
        await cache.set('ttl-key', 'value', 1); // 1 second TTL

        // Value should exist immediately
        expect(await cache.get('ttl-key')).toBe('value');

        // Wait for expiration
        await new Promise(r => setTimeout(r, 1100));
        expect(await cache.get('ttl-key')).toBeNull();
    });

    test('delete removes value', async () => {
        await cache.set('to-delete', 'value');
        expect(await cache.get('to-delete')).toBe('value');

        const deleted = await cache.delete('to-delete');
        expect(deleted).toBe(true);
        expect(await cache.get('to-delete')).toBeNull();
    });

    test('delete returns false for non-existent key', async () => {
        const deleted = await cache.delete('non-existent');
        expect(deleted).toBe(false);
    });

    test('has returns true for existing key', async () => {
        await cache.set('exists', 'value');
        expect(await cache.has('exists')).toBe(true);
    });

    test('has returns false for non-existent key', async () => {
        expect(await cache.has('does-not-exist')).toBe(false);
    });

    test('has returns false for expired key', async () => {
        await cache.set('expired', 'value', 1);
        await new Promise(r => setTimeout(r, 1100));
        expect(await cache.has('expired')).toBe(false);
    });

    test('flush clears all values', async () => {
        await cache.set('key1', 'value1');
        await cache.set('key2', 'value2');

        await cache.flush();

        expect(await cache.get('key1')).toBeNull();
        expect(await cache.get('key2')).toBeNull();
    });
});
