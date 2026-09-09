/**
 * Queue Manager
 * Facade for job queue operations
 */

import {
    type QueueDriver,
    type Job,
    SyncDriver,
    MemoryQueueDriver,
    RedisQueueDriver,
    createRedisQueue,
    IoredisQueueDriver,
    createIoredisQueue,
} from './drivers';

export type { QueueDriver, Job };

type JobHandler<T = unknown> = (data: T) => Promise<void>;

// Default queue driver
let queueDriver: QueueDriver = new SyncDriver();

// Job handlers registry
const handlers = new Map<string, JobHandler>();

/**
 * Set the queue driver
 */
export function setQueueDriver(driver: QueueDriver): void {
    queueDriver = driver;
}

/**
 * Configure queue from environment
 *
 * QUEUE_DRIVER=redis resolves to the standard-Redis (ioredis) driver when
 * REDIS_URL is set, and falls back to the Upstash REST driver when only
 * UPSTASH_REDIS_URL/UPSTASH_REDIS_TOKEN are configured.
 */
export function configureQueueFromEnv(queueName?: string): void {
    const driver = process.env.QUEUE_DRIVER || 'sync';

    if (driver === 'redis') {
        if (process.env.REDIS_URL) {
            try {
                queueDriver = createIoredisQueue(queueName);
                console.log('[QUEUE] Using Redis driver (ioredis, REDIS_URL)');
            } catch (error) {
                console.warn('[QUEUE] Failed to create ioredis driver, falling back to sync:', error);
                queueDriver = new SyncDriver();
            }
        } else {
            try {
                queueDriver = createRedisQueue(queueName);
                console.log('[QUEUE] Using Redis driver (Upstash REST)');
            } catch (error) {
                console.warn('[QUEUE] Failed to create Redis driver, falling back to sync:', error);
                queueDriver = new SyncDriver();
            }
        }
    } else if (driver === 'memory') {
        queueDriver = new MemoryQueueDriver();
    } else {
        queueDriver = new SyncDriver();
    }
}

/**
 * Register a job handler
 */
export function registerJobHandler<T>(type: string, handler: JobHandler<T>): void {
    handlers.set(type, handler as JobHandler);

    // If using sync driver, also register there
    if (queueDriver instanceof SyncDriver) {
        queueDriver.registerHandler(type, handler);
    }
}

/**
 * Queue facade
 */
export const queue = {
    /**
     * Get the current queue driver
     */
    getDriver(): QueueDriver {
        return queueDriver;
    },

    /**
     * Push a job to the queue
     */
    async dispatch<T>(type: string, data: T, delay?: number): Promise<string> {
        return queueDriver.push({ type, data, delay });
    },

    /**
     * Process jobs (for worker mode)
     */
    async processJobs(maxJobs: number = 10): Promise<number> {
        let processed = 0;

        for (let i = 0; i < maxJobs; i++) {
            const job = await queueDriver.pop();
            if (!job) break;

            const handler = handlers.get(job.type);
            if (!handler) {
                console.warn(`[QUEUE] No handler for job type: ${job.type}`);
                await queueDriver.fail(job.id, new Error('No handler registered'));
                continue;
            }

            try {
                await handler(job.data);
                await queueDriver.ack(job.id);
                processed++;
            } catch (error) {
                await queueDriver.fail(job.id, error instanceof Error ? error : new Error(String(error)));
            }
        }

        return processed;
    },

    /**
     * Get current queue size
     */
    async size(): Promise<number> {
        return queueDriver.size();
    },

    /**
     * Start a worker loop that continuously processes jobs.
     *
     * The loop is self-healing: an error thrown by pop/ack/fail (bad job
     * payload, Redis connection blip) is caught per iteration and the loop
     * backs off and retries instead of dying. A dead loop looks identical to
     * a healthy one from the outside while jobs silently pile up — that
     * failure mode cost us a 400k-job backlog on 2026-09-09.
     */
    async startWorker(pollIntervalMs: number = 1000): Promise<() => void> {
        let running = true;

        const loop = async () => {
            let consecutiveErrors = 0;
            while (running) {
                try {
                    const processed = await queue.processJobs(10);
                    consecutiveErrors = 0;
                    if (processed === 0) {
                        // No jobs, wait before polling again
                        await new Promise(r => setTimeout(r, pollIntervalMs));
                    }
                } catch (error) {
                    consecutiveErrors++;
                    const backoffMs = Math.min(pollIntervalMs * Math.pow(2, consecutiveErrors), 30_000);
                    console.error(`[QUEUE] Worker loop error (streak ${consecutiveErrors}), retrying in ${backoffMs}ms:`, error);
                    await new Promise(r => setTimeout(r, backoffMs));
                }
            }
        };

        // Start worker in background
        loop().catch(err => console.error('[QUEUE] Worker loop exited unexpectedly:', err));

        // Return stop function
        return () => { running = false; };
    },
};

export { SyncDriver, MemoryQueueDriver, RedisQueueDriver, createRedisQueue, IoredisQueueDriver, createIoredisQueue };
