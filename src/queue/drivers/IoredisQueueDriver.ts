/**
 * ioredis Queue Driver
 * Standard Redis client for self-hosted / container-network Redis.
 *
 * Semantics mirror RedisDriver.ts (same sorted-set keys, same job JSON shape,
 * same visibility-timeout pattern) so a deployment can switch between the
 * Upstash REST client and a standard Redis server with no data migration.
 *
 * Unlike the Upstash REST SDK, ioredis returns sorted-set members as raw
 * strings, so JSON round-trips are exact and zrem can remove the original
 * member reliably.
 */

import IORedis from 'ioredis';
import type { QueueDriver, Job } from './index';

interface RedisJob {
    id: string;
    type: string;
    data: unknown;
    attempts: number;
    maxAttempts: number;
    createdAt: number;
    visibleAt: number;
}

export class IoredisQueueDriver implements QueueDriver {
    private redis: IORedis;
    private queueKey: string;
    private processingKey: string;
    private visibilityTimeout: number;

    constructor(options: {
        url?: string;
        /** Pre-built client (used by tests to inject an in-memory fake) */
        client?: IORedis;
        queueName?: string;
        visibilityTimeoutMs?: number;
    }) {
        if (options.client) {
            this.redis = options.client;
        } else {
            if (!options.url) {
                throw new Error('url or client is required');
            }
            // Bounded retries + no offline queue: connection errors surface to the
            // caller (and to the worker loop's error handling) instead of hanging
            // or silently queueing commands forever.
            this.redis = new IORedis(options.url, {
                maxRetriesPerRequest: 2,
                enableOfflineQueue: false,
                retryStrategy: (times) => Math.min(times * 200, 5_000),
                lazyConnect: false,
            });
            this.redis.on('error', (err) => {
                console.error('[QUEUE][ioredis] connection error:', err.message);
            });
        }
        const name = options.queueName || 'default';
        this.queueKey = `queue:${name}`;
        this.processingKey = `queue:${name}:processing`;
        this.visibilityTimeout = options.visibilityTimeoutMs || 30000; // 30 seconds
    }

    async push<T>(job: { type: string; data: T; delay?: number }): Promise<string> {
        const id = `job-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const now = Date.now();
        const visibleAt = job.delay ? now + job.delay : now;

        const redisJob: RedisJob = {
            id,
            type: job.type,
            data: job.data,
            attempts: 0,
            maxAttempts: 3,
            createdAt: now,
            visibleAt,
        };

        await this.redis.zadd(this.queueKey, String(visibleAt), JSON.stringify(redisJob));

        return id;
    }

    async pop(): Promise<Job | null> {
        const now = Date.now();

        // Get the oldest visible job (score <= now)
        const results = await this.redis.zrangebyscore(
            this.queueKey,
            '-inf',
            now,
            'LIMIT',
            0,
            1
        );

        if (!results || results.length === 0) {
            return null;
        }

        const jobStr = results[0];
        const job: RedisJob = JSON.parse(jobStr);

        // Remove from queue atomically enough for a single-consumer queue:
        // if another worker won the zrem race, try the next job.
        const removed = await this.redis.zrem(this.queueKey, jobStr);
        if (removed === 0) {
            return this.pop();
        }

        // Increment attempts
        job.attempts++;

        // Add to processing set with visibility timeout
        const processingJob = {
            ...job,
            visibleAt: now + this.visibilityTimeout,
        };

        await this.redis.zadd(
            this.processingKey,
            String(processingJob.visibleAt),
            JSON.stringify(processingJob)
        );

        return {
            id: job.id,
            type: job.type,
            data: job.data,
            attempts: job.attempts,
            maxAttempts: job.maxAttempts,
            createdAt: new Date(job.createdAt),
        };
    }

    async ack(jobId: string): Promise<void> {
        // Remove from processing set
        const members = await this.redis.zrange(this.processingKey, 0, -1);
        for (const member of members) {
            const job = JSON.parse(member);
            if (job.id === jobId) {
                await this.redis.zrem(this.processingKey, member);
                break;
            }
        }
    }

    async fail(jobId: string, error: Error): Promise<void> {
        const members = await this.redis.zrange(this.processingKey, 0, -1);

        for (const member of members) {
            const job: RedisJob = JSON.parse(member);
            if (job.id === jobId) {
                await this.redis.zrem(this.processingKey, member);

                // If under max attempts, re-queue with backoff
                if (job.attempts < job.maxAttempts) {
                    const backoffMs = Math.pow(2, job.attempts) * 1000; // Exponential backoff
                    job.visibleAt = Date.now() + backoffMs;

                    await this.redis.zadd(this.queueKey, String(job.visibleAt), JSON.stringify(job));

                    console.log(`[QUEUE] Job ${jobId} failed, retry #${job.attempts} in ${backoffMs}ms`);
                } else {
                    console.error(`[QUEUE] Job ${jobId} permanently failed after ${job.attempts} attempts:`, error.message);
                }
                break;
            }
        }
    }

    async retry(jobId: string): Promise<void> {
        const members = await this.redis.zrange(this.processingKey, 0, -1);

        for (const member of members) {
            const job: RedisJob = JSON.parse(member);
            if (job.id === jobId) {
                await this.redis.zrem(this.processingKey, member);
                job.visibleAt = Date.now();

                await this.redis.zadd(this.queueKey, String(job.visibleAt), JSON.stringify(job));
                break;
            }
        }
    }

    async size(): Promise<number> {
        return this.redis.zcard(this.queueKey);
    }

    /**
     * Get processing queue size
     */
    async processingSize(): Promise<number> {
        return this.redis.zcard(this.processingKey);
    }

    /**
     * Reclaim stale processing jobs
     * Should be called periodically to handle crashed workers
     */
    async reclaimStaleJobs(): Promise<number> {
        const now = Date.now();
        const staleJobs = await this.redis.zrangebyscore(this.processingKey, '-inf', now);

        let reclaimed = 0;
        for (const jobStr of staleJobs) {
            const job: RedisJob = JSON.parse(jobStr);

            // Remove from processing
            await this.redis.zrem(this.processingKey, jobStr);

            // Re-queue with immediate visibility
            job.visibleAt = now;
            await this.redis.zadd(this.queueKey, String(now), JSON.stringify(job));

            reclaimed++;
        }

        if (reclaimed > 0) {
            console.log(`[QUEUE] Reclaimed ${reclaimed} stale jobs`);
        }

        return reclaimed;
    }

    /**
     * Get monitoring stats for Pulse
     */
    async getQueueStats(): Promise<{ waiting: number; active: number; failed: number; delayed: number }> {
        const waiting = await this.redis.zcard(this.queueKey);
        const active = await this.redis.zcard(this.processingKey);

        const now = Date.now();
        const visible = await this.redis.zcount(this.queueKey, '-inf', now);
        const delayed = Math.max(0, waiting - visible);

        // Failed jobs are dropped after max attempts (logged), so there is no
        // dedicated failed set — same as the Upstash driver.
        return { waiting, active, failed: 0, delayed };
    }

    /**
     * Get failed jobs for Pulse
     */
    async getFailedJobs(_limit: number = 20): Promise<Array<{ id: string; job: string; error: string; failedAt: number }>> {
        // Placeholder until strict failed job storage is implemented
        return [];
    }

    /**
     * Close the underlying connection (for graceful shutdown / tests)
     */
    async close(): Promise<void> {
        await this.redis.quit();
    }
}

/**
 * Create ioredis queue driver from environment variables
 */
export function createIoredisQueue(queueName?: string): IoredisQueueDriver {
    const url = process.env.REDIS_URL;

    if (!url) {
        throw new Error('REDIS_URL must be set');
    }

    return new IoredisQueueDriver({ url, queueName });
}
