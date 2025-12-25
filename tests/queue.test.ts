import { describe, test, expect, beforeEach } from 'bun:test';
import { SyncDriver, MemoryQueueDriver } from '../src/queue/drivers';

describe('SyncDriver Queue', () => {
    let driver: SyncDriver;

    beforeEach(() => {
        driver = new SyncDriver();
    });

    test('push executes job immediately when handler registered', async () => {
        let executedData: any = null;

        driver.registerHandler('test-job', async (data) => {
            executedData = data;
        });

        await driver.push({ type: 'test-job', data: { foo: 'bar' } });

        expect(executedData).toEqual({ foo: 'bar' });
    });

    test('push logs warning for unregistered handler', async () => {
        // Should not throw
        const id = await driver.push({ type: 'unknown-job', data: {} });
        expect(id).toContain('sync-');
    });

    test('pop returns null (sync driver executes immediately)', async () => {
        const job = await driver.pop();
        expect(job).toBeNull();
    });

    test('size returns 0', async () => {
        expect(await driver.size()).toBe(0);
    });
});

describe('MemoryQueueDriver Queue', () => {
    let driver: MemoryQueueDriver;

    beforeEach(() => {
        driver = new MemoryQueueDriver();
    });

    test('push adds job to queue', async () => {
        const id = await driver.push({ type: 'job', data: { x: 1 } });

        expect(id).toContain('mem-');
        expect(await driver.size()).toBe(1);
    });

    test('pop retrieves and removes job from queue', async () => {
        await driver.push({ type: 'first', data: { order: 1 } });
        await driver.push({ type: 'second', data: { order: 2 } });

        const job1 = await driver.pop();
        expect(job1?.type).toBe('first');
        expect(job1?.data).toEqual({ order: 1 });
        expect(await driver.size()).toBe(1);

        const job2 = await driver.pop();
        expect(job2?.type).toBe('second');
        expect(await driver.size()).toBe(0);
    });

    test('pop returns null when queue is empty', async () => {
        const job = await driver.pop();
        expect(job).toBeNull();
    });

    test('push with delay adds job after timeout', async () => {
        await driver.push({ type: 'delayed', data: {}, delay: 100 });

        // Job not added immediately
        expect(await driver.size()).toBe(0);

        // Wait for delay
        await new Promise(r => setTimeout(r, 150));
        expect(await driver.size()).toBe(1);
    });
});
