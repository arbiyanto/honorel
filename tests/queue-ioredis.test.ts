import { describe, test, expect, beforeEach } from 'bun:test';
import type IORedis from 'ioredis';
import { IoredisQueueDriver } from '../src/queue/drivers/IoredisQueueDriver';
import { memberToString, memberToJob } from '../src/queue/drivers/RedisDriver';

/**
 * Minimal in-memory stand-in for the ioredis surface the queue driver uses.
 * Mirrors Redis sorted-set semantics: members are kept as RAW STRINGS (the
 * behavior that distinguishes ioredis from the Upstash REST SDK).
 */
class FakeRedis {
    public errors: Error[] = [];
    private sets = new Map<string, Map<string, number>>();

    private set(key: string): Map<string, number> {
        if (!this.sets.has(key)) this.sets.set(key, new Map());
        return this.sets.get(key)!;
    }

    async zadd(key: string, score: string, member: string): Promise<number> {
        const existed = this.set(key).has(member);
        this.set(key).set(member, Number(score));
        return existed ? 0 : 1;
    }

    async zrangebyscore(key: string, min: string, max: string, ...rest: unknown[]): Promise<string[]> {
        const limitIdx = rest.indexOf('LIMIT');
        let offset = 0;
        let count = Infinity;
        if (limitIdx !== -1) {
            offset = Number(rest[limitIdx + 1]);
            count = Number(rest[limitIdx + 2]);
        }
        const minN = min === '-inf' ? -Infinity : Number(min);
        const maxN = max === '+inf' ? Infinity : Number(max);
        const entries = [...this.set(key).entries()]
            .filter(([, score]) => score >= minN && score <= maxN)
            .sort((a, b) => a[1] - b[1])
            .map(([member]) => member);
        return entries.slice(offset, offset + count);
    }

    async zrem(key: string, ...members: string[]): Promise<number> {
        const set = this.set(key);
        let removed = 0;
        for (const m of members) {
            if (set.has(m)) {
                set.delete(m);
                removed++;
            }
        }
        return removed;
    }

    async zrange(key: string, _start: number, _stop: number): Promise<string[]> {
        return [...this.set(key).entries()]
            .sort((a, b) => a[1] - b[1])
            .map(([member]) => member);
    }

    async zcard(key: string): Promise<number> {
        return this.set(key).size;
    }

    async zcount(key: string, min: string, max: string): Promise<number> {
        const minN = min === '-inf' ? -Infinity : Number(min);
        const maxN = max === '+inf' ? Infinity : Number(max);
        return [...this.set(key).values()].filter((s) => s >= minN && s <= maxN).length;
    }

    on(_event: string, _cb: (err: Error) => void): this {
        return this;
    }

    async quit(): Promise<void> {}
}

function makeDriver(): IoredisQueueDriver {
    return new IoredisQueueDriver({
        client: new FakeRedis() as unknown as IORedis,
        queueName: 'test',
    });
}

describe('IoredisQueueDriver', () => {
    let driver: IoredisQueueDriver;

    beforeEach(() => {
        driver = makeDriver();
    });

    test('push then pop returns the job with attempts incremented', async () => {
        await driver.push({ type: 'test-job', data: { foo: 'bar' } });

        expect(await driver.size()).toBe(1);

        const job = await driver.pop();
        expect(job).not.toBeNull();
        expect(job!.type).toBe('test-job');
        expect(job!.data).toEqual({ foo: 'bar' });
        expect(job!.attempts).toBe(1);
        expect(job!.maxAttempts).toBe(3);

        // Popped job left the waiting set and entered the processing set
        expect(await driver.size()).toBe(0);
        expect(await driver.processingSize()).toBe(1);
    });

    test('pop returns null when queue is empty', async () => {
        expect(await driver.pop()).toBeNull();
    });

    test('pop honors delay via score (job not visible until visibleAt)', async () => {
        await driver.push({ type: 'delayed', data: {}, delay: 60_000 });
        expect(await driver.size()).toBe(1);
        expect(await driver.pop()).toBeNull();
    });

    test('ack removes the job from the processing set', async () => {
        await driver.push({ type: 'job', data: {} });
        const job = await driver.pop();
        await driver.ack(job!.id);
        expect(await driver.processingSize()).toBe(0);
    });

    test('fail re-queues with backoff when under max attempts', async () => {
        await driver.push({ type: 'job', data: {} });
        const job = await driver.pop();

        await driver.fail(job!.id, new Error('boom'));

        // Re-queued with a future visibleAt (exponential backoff)
        expect(await driver.size()).toBe(1);
        expect(await driver.processingSize()).toBe(0);
        expect(await driver.pop()).toBeNull();
    });

    test('retry re-queues with immediate visibility', async () => {
        await driver.push({ type: 'job', data: {} });
        const job = await driver.pop();

        await driver.retry(job!.id);

        expect(await driver.size()).toBe(1);
        const again = await driver.pop();
        expect(again).not.toBeNull();
        expect(again!.attempts).toBe(2);
    });

    test('reclaimStaleJobs re-queues processing jobs past their visibility timeout', async () => {
        const d = driver as unknown as { redis: FakeRedis; processingKey: string; queueKey: string };
        const staleJob = {
            id: 'stale-1', type: 't', data: {}, attempts: 1, maxAttempts: 3,
            createdAt: Date.now() - 60_000, visibleAt: Date.now() - 30_000,
        };
        await d.redis.zadd(d.processingKey, String(staleJob.visibleAt), JSON.stringify(staleJob));
        expect(await driver.processingSize()).toBe(1);

        const reclaimed = await driver.reclaimStaleJobs();
        expect(reclaimed).toBe(1);
        expect(await driver.processingSize()).toBe(0);
        expect(await driver.size()).toBe(1);

        const job = await driver.pop();
        expect(job!.id).toBe('stale-1');
    });

    test('getQueueStats reports waiting, active, delayed', async () => {
        await driver.push({ type: 'now', data: {} });
        await driver.push({ type: 'later', data: {}, delay: 60_000 });

        const stats = await (driver as unknown as { getQueueStats: () => Promise<{ waiting: number; active: number; delayed: number }> }).getQueueStats();
        expect(stats.waiting).toBe(2);
        expect(stats.delayed).toBe(1);
        expect(stats.active).toBe(0);

        const job = await driver.pop();
        expect(job!.type).toBe('now');
        const stats2 = await (driver as unknown as { getQueueStats: () => Promise<{ waiting: number; active: number; delayed: number }> }).getQueueStats();
        expect(stats2.waiting).toBe(1);
        expect(stats2.active).toBe(1);
        expect(stats2.delayed).toBe(1);
    });
});

describe('Upstash member normalization', () => {
    test('memberToString passes strings through unchanged', () => {
        const s = '{"id":"job-1","type":"t"}';
        expect(memberToString(s)).toBe(s);
    });

    test('memberToString re-stringifies auto-deserialized objects identically', () => {
        const original = JSON.stringify({ id: 'job-1', type: 't', attempts: 0, createdAt: 1776686326960, data: { a: 1 } });
        const deserialized = JSON.parse(original);
        expect(memberToString(deserialized)).toBe(original);
    });

    test('memberToJob parses strings and passes objects through', () => {
        const job = { id: 'j', type: 't', data: {}, attempts: 0, maxAttempts: 3, createdAt: 1, visibleAt: 1 };
        expect(memberToJob(JSON.stringify(job))).toEqual(job);
        expect(memberToJob(job)).toBe(job);
    });
});
