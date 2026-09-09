/**
 * Queue Job Base Class
 */
export interface Job<T = unknown> {
    readonly type: string;
    readonly data: T;
    readonly id: string;
    readonly attempts: number;
    readonly maxAttempts: number;
    readonly createdAt: Date;
}

/**
 * Queue Driver Interface
 */
export interface QueueDriver {
    push<T>(job: { type: string; data: T; delay?: number }): Promise<string>;
    pop(): Promise<Job | null>;
    ack(jobId: string): Promise<void>;
    fail(jobId: string, error: Error): Promise<void>;
    retry(jobId: string): Promise<void>;
    size(): Promise<number>;
}

/**
 * Sync driver - executes jobs immediately (for development)
 */
export class SyncDriver implements QueueDriver {
    private handlers = new Map<string, (data: unknown) => Promise<void>>();

    registerHandler<T>(type: string, handler: (data: T) => Promise<void>): void {
        this.handlers.set(type, handler as (data: unknown) => Promise<void>);
    }

    async push<T>(job: { type: string; data: T }): Promise<string> {
        const handler = this.handlers.get(job.type);
        if (handler) {
            try {
                await handler(job.data);
            } catch (error) {
                console.error(`[QUEUE] Sync job "${job.type}" failed:`, error);
            }
        } else {
            console.warn(`[QUEUE] No handler registered for job type: ${job.type}`);
        }
        return `sync-${Date.now()}`;
    }

    async pop(): Promise<Job | null> {
        return null; // Sync driver executes immediately
    }

    async ack(): Promise<void> { }
    async fail(): Promise<void> { }
    async retry(): Promise<void> { }
    async size(): Promise<number> { return 0; }
}

/**
 * Memory driver - in-memory queue (for development/testing)
 */
export class MemoryQueueDriver implements QueueDriver {
    private jobs: Job[] = [];
    private idCounter = 0;

    async push<T>(job: { type: string; data: T; delay?: number }): Promise<string> {
        const id = `mem-${++this.idCounter}`;
        const newJob: Job<T> = {
            id,
            type: job.type,
            data: job.data,
            attempts: 0,
            maxAttempts: 3,
            createdAt: new Date(),
        };

        if (job.delay) {
            setTimeout(() => {
                this.jobs.push(newJob);
            }, job.delay);
        } else {
            this.jobs.push(newJob);
        }

        return id;
    }

    async pop(): Promise<Job | null> {
        return this.jobs.shift() || null;
    }

    async ack(_jobId: string): Promise<void> {
        // Job already removed in pop
    }

    async fail(jobId: string, error: Error): Promise<void> {
        console.error(`[QUEUE] Job ${jobId} failed:`, error.message);
    }

    async retry(_jobId: string): Promise<void> {
        // In a real implementation, this would re-queue the job
    }

    async size(): Promise<number> {
        return this.jobs.length;
    }
}

export { RedisQueueDriver, createRedisQueue } from './RedisDriver';
export { IoredisQueueDriver, createIoredisQueue } from './IoredisQueueDriver';
