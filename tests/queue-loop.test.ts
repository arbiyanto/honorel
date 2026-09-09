import { describe, test, expect } from 'bun:test';
import type { QueueDriver, Job } from '../src/queue/drivers';
import { setQueueDriver, registerJobHandler, queue } from '../src/queue/index';

/**
 * Driver whose pop() throws for the first N calls, then behaves like a
 * memory queue. Simulates the 2026-09-09 failure: one bad pop used to kill
 * the worker loop forever while producers kept pushing.
 */
class FlakyDriver implements QueueDriver {
    private jobs: Job[] = [];
    public throwCount: number;
    public popCalls = 0;

    constructor(failures: number) {
        this.throwCount = failures;
    }

    async push<T>(job: { type: string; data: T }): Promise<string> {
        const j: Job = {
            id: `flaky-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            type: job.type,
            data: job.data,
            attempts: 0,
            maxAttempts: 3,
            createdAt: new Date(),
        };
        this.jobs.push(j);
        return j.id;
    }

    async pop(): Promise<Job | null> {
        this.popCalls++;
        if (this.throwCount > 0) {
            this.throwCount--;
            throw new SyntaxError('JSON Parse error: Unexpected identifier "object"');
        }
        return this.jobs.shift() ?? null;
    }

    async ack(): Promise<void> {}
    async fail(): Promise<void> {}
    async retry(): Promise<void> {}
    async size(): Promise<number> { return this.jobs.length; }
}

describe('queue worker loop resilience', () => {
    test('loop survives pop() errors and still processes later jobs', async () => {
        const driver = new FlakyDriver(2);
        setQueueDriver(driver);

        let handled = 0;
        registerJobHandler('resilience-test', async () => {
            handled++;
        });

        await driver.push({ type: 'resilience-test', data: {} });

        const stop = await queue.startWorker(20);

        // The first two pops throw; the loop must back off and retry, then
        // process the pushed job. Wait long enough for the backoff (20ms * 2^2).
        const deadline = Date.now() + 5_000;
        while (handled === 0 && Date.now() < deadline) {
            await new Promise(r => setTimeout(r, 25));
        }

        stop();
        expect(handled).toBe(1);
        expect(driver.popCalls).toBeGreaterThanOrEqual(3);
    });
});
