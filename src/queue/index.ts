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
 */
export function configureQueueFromEnv(queueName?: string): void {
    const driver = process.env.QUEUE_DRIVER || 'sync';

    if (driver === 'redis') {
        try {
            queueDriver = createRedisQueue(queueName);
            console.log('[QUEUE] Using Redis driver');
        } catch (error) {
            console.warn('[QUEUE] Failed to create Redis driver, falling back to sync:', error);
            queueDriver = new SyncDriver();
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
     * Start a worker loop that continuously processes jobs
     */
    async startWorker(pollIntervalMs: number = 1000): Promise<() => void> {
        let running = true;

        const loop = async () => {
            while (running) {
                const processed = await queue.processJobs(10);
                if (processed === 0) {
                    // No jobs, wait before polling again
                    await new Promise(r => setTimeout(r, pollIntervalMs));
                }
            }
        };

        // Start worker in background
        loop().catch(console.error);

        // Return stop function
        return () => { running = false; };
    },
};

export { SyncDriver, MemoryQueueDriver, RedisQueueDriver, createRedisQueue };
