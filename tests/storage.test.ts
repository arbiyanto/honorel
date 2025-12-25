import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { LocalDriver } from '../src/storage/drivers/LocalDriver';
import { unlink, rmdir, readdir } from 'fs/promises';
import { join } from 'path';

describe('LocalDriver Storage', () => {
    const testDir = './test-storage';
    let storage: LocalDriver;

    beforeEach(async () => {
        storage = new LocalDriver(testDir, '/test-storage');
    });

    afterEach(async () => {
        // Cleanup test files
        try {
            const files = await readdir(testDir, { recursive: true });
            for (const file of files) {
                const fullPath = join(testDir, file);
                try {
                    await unlink(fullPath);
                } catch { /* ignore */ }
            }
            await rmdir(testDir, { recursive: true });
        } catch { /* ignore if dir doesn't exist */ }
    });

    test('put and get stores and retrieves file', async () => {
        await storage.put('test.txt', 'Hello World');

        const content = await storage.get('test.txt');
        expect(content).not.toBeNull();
        expect(content!.toString()).toBe('Hello World');
    });

    test('put creates nested directories', async () => {
        await storage.put('nested/deep/file.txt', 'Nested content');

        const content = await storage.get('nested/deep/file.txt');
        expect(content).not.toBeNull();
        expect(content!.toString()).toBe('Nested content');
    });

    test('get returns null for non-existent file', async () => {
        const content = await storage.get('does-not-exist.txt');
        expect(content).toBeNull();
    });

    test('exists returns true for existing file', async () => {
        await storage.put('exists.txt', 'content');
        expect(await storage.exists('exists.txt')).toBe(true);
    });

    test('exists returns false for non-existent file', async () => {
        expect(await storage.exists('does-not-exist.txt')).toBe(false);
    });

    test('delete removes file', async () => {
        await storage.put('to-delete.txt', 'content');
        expect(await storage.exists('to-delete.txt')).toBe(true);

        const deleted = await storage.delete('to-delete.txt');
        expect(deleted).toBe(true);
        expect(await storage.exists('to-delete.txt')).toBe(false);
    });

    test('delete returns false for non-existent file', async () => {
        const deleted = await storage.delete('non-existent');
        expect(deleted).toBe(false);
    });

    test('url returns correct URL path', async () => {
        await storage.put('image.png', Buffer.from('fake image'));
        const url = await storage.url('image.png');
        expect(url).toBe('/test-storage/image.png');
    });

    test('copy duplicates file', async () => {
        await storage.put('original.txt', 'Original content');

        const copied = await storage.copy('original.txt', 'copy.txt');
        expect(copied).toBe(true);

        const content = await storage.get('copy.txt');
        expect(content!.toString()).toBe('Original content');
    });

    test('move relocates file', async () => {
        await storage.put('source.txt', 'Moving content');

        const moved = await storage.move('source.txt', 'dest.txt');
        expect(moved).toBe(true);

        expect(await storage.exists('source.txt')).toBe(false);

        const content = await storage.get('dest.txt');
        expect(content!.toString()).toBe('Moving content');
    });
});
