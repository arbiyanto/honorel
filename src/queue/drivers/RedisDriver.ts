/**
 * Redis Queue Driver
 * Uses Upstash Redis for serverless-friendly job queues
 * Implements a reliable queue pattern with visibility timeout
 */

import { Redis } from '@upstash/redis';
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

/**
 * Normalize a zset member to its original JSON string.
 *
 * The Upstash REST SDK auto-deserializes members: a job stored via
 * JSON.stringify comes back as a parsed object. JSON key order survives the
 * round-trip, so re-stringifying reproduces the exact stored member (needed
 * for zrem) and the parsed form is used directly. Without this, pop() crashes
 * on JSON.parse(object) — the 2026-09-09 400k-job backlog root cause.
 */
export function memberToString(member: unknown): string {
    return typeof member === 'string' ? member : JSON.stringify(member);
}

export function memberToJob(member: unknown): RedisJob {
    return typeof member === 'string' ? JSON.parse(member) : (member as RedisJob);
}

export class RedisQueueDriver implements QueueDriver {
    private redis: Redis;
    private queueKey: string;
    private processingKey: string;
    private visibilityTimeout: number;

    constructor(options: {
        url: string;
        token: string;
        queueName?: string;
        visibilityTimeoutMs?: number;
    }) {
        this.redis = new Redis({
            url: options.url,
            token: options.token,
        });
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

        // Add to sorted set with visibleAt as score
        await this.redis.zadd(this.queueKey, {
            score: visibleAt,
            member: JSON.stringify(redisJob),
        });

        return id;
    }

    async pop(): Promise<Job | null> {
        const now = Date.now();

        // Get jobs that are visible (score <= now)
        // Get jobs that are visible (score <= now)
        const results = await this.redis.zrange<string[]>(
            this.queueKey,
            0,
            now,
            { byScore: true, offset: 0, count: 1 }
        );

        if (!results || results.length === 0) {
            return null;
        }

        const jobStr = memberToString(results[0]);
        const job: RedisJob = memberToJob(results[0]);

        // Remove from queue atomically
        const removed = await this.redis.zrem(this.queueKey, jobStr);
        if (removed === 0) {
            // Another worker got it, try again
            return this.pop();
        }

        // Increment attempts
        job.attempts++;

        // Add to processing set with visibility timeout
        const processingJob = {
            ...job,
            visibleAt: now + this.visibilityTimeout,
        };

        await this.redis.zadd(this.processingKey, {
            score: processingJob.visibleAt,
            member: JSON.stringify(processingJob),
        });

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
        const members = await this.redis.zrange<string[]>(this.processingKey, 0, -1);
        for (const member of members) {
            const job = memberToJob(member);
            if (job.id === jobId) {
                await this.redis.zrem(this.processingKey, memberToString(member));
                break;
            }
        }
    }

    async fail(jobId: string, error: Error): Promise<void> {
        const members = await this.redis.zrange<string[]>(this.processingKey, 0, -1);

        for (const member of members) {
            const job: RedisJob = memberToJob(member);
            if (job.id === jobId) {
                await this.redis.zrem(this.processingKey, memberToString(member));

                // If under max attempts, re-queue with backoff
                if (job.attempts < job.maxAttempts) {
                    const backoffMs = Math.pow(2, job.attempts) * 1000; // Exponential backoff
                    job.visibleAt = Date.now() + backoffMs;

                    await this.redis.zadd(this.queueKey, {
                        score: job.visibleAt,
                        member: JSON.stringify(job),
                    });

                    console.log(`[QUEUE] Job ${jobId} failed, retry #${job.attempts} in ${backoffMs}ms`);
                } else {
                    console.error(`[QUEUE] Job ${jobId} permanently failed after ${job.attempts} attempts:`, error.message);
                }
                break;
            }
        }
    }

    async retry(jobId: string): Promise<void> {
        const members = await this.redis.zrange<string[]>(this.processingKey, 0, -1);

        for (const member of members) {
            const job: RedisJob = memberToJob(member);
            if (job.id === jobId) {
                await this.redis.zrem(this.processingKey, memberToString(member));
                job.visibleAt = Date.now();

                await this.redis.zadd(this.queueKey, {
                    score: job.visibleAt,
                    member: JSON.stringify(job),
                });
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
        const staleJobs = await this.redis.zrange<string[]>(
            this.processingKey,
            0,
            now,
            { byScore: true }
        );

        let reclaimed = 0;
        for (const jobStrRaw of staleJobs) {
            const jobStr = memberToString(jobStrRaw);
            const job: RedisJob = memberToJob(jobStrRaw);

            // Remove from processing
            await this.redis.zrem(this.processingKey, jobStr);

            // Re-queue with immediate visibility
            job.visibleAt = now;
            await this.redis.zadd(this.queueKey, {
                score: now,
                member: jobStr,
            });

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
        const waiting = await this.redis.llen(this.queueKey);
        const active = await this.redis.zcard(this.processingKey);
        // We need a dedicated failed list for accurate counting and retrieval
        // The current implementation re-queues failed jobs or logs them.
        // To support Pulse properly, we should push to a failed list in the 'fail' method.
        // For now, let's assume a 'failed' key convention for future compat or just checking the processing key which might hold stuck jobs.

        // Let's implement a 'failed' list concept in the future. 
        // For now, return what we can. 
        return { waiting, active, failed: 0, delayed: 0 };
    }

    /**
     * Get failed jobs for Pulse
     */
    async getFailedJobs(_limit: number = 20): Promise<Array<{ id: string; job: string; error: string; failedAt: number }>> {
        // Placeholder until strict failed job storage is implemented
        return [];
    }
}

/**
 * Create Redis queue driver from environment variables
 */
export function createRedisQueue(queueName?: string): RedisQueueDriver {
    const url = process.env.UPSTASH_REDIS_URL;
    const token = process.env.UPSTASH_REDIS_TOKEN;

    if (!url || !token) {
        throw new Error('UPSTASH_REDIS_URL and UPSTASH_REDIS_TOKEN must be set');
    }

    return new RedisQueueDriver({ url, token, queueName });
}
