/**
 * Rate Limiter Middleware
 * Simple in-memory rate limiter (use Redis for production with multiple instances)
 */

import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';

interface RateLimitConfig {
    windowMs: number;     // Time window in milliseconds
    maxRequests: number;  // Max requests per window
    keyGenerator?: (c: Context) => string; // Function to generate key (default: IP)
}

interface RateLimitEntry {
    count: number;
    resetAt: number;
}

// In-memory store (use Redis for production)
const store = new Map<string, RateLimitEntry>();

/**
 * Clear rate limit store - use in tests to reset state
 */
export function clearRateLimitStore() {
    store.clear();
}

// Track last cleanup time to avoid cleaning on every request
let lastCleanup = 0;
const CLEANUP_INTERVAL = 60000; // Cleanup every minute

/**
 * Cleanup old entries - called lazily during requests instead of setInterval
 * (setInterval is not allowed at global scope in Cloudflare Workers)
 */
function maybeCleanup(): void {
    const now = Date.now();
    if (now - lastCleanup < CLEANUP_INTERVAL) return;
    lastCleanup = now;

    for (const [key, entry] of store.entries()) {
        if (entry.resetAt < now) {
            store.delete(key);
        }
    }
}


/**
 * Get client IP from request
 */
function getClientIP(c: Context): string {
    // Check trusted proxy headers first
    const xForwardedFor = c.req.header('X-Forwarded-For');
    if (xForwardedFor) {
        return xForwardedFor.split(',')[0].trim();
    }

    const xRealIP = c.req.header('X-Real-IP');
    if (xRealIP) {
        return xRealIP;
    }

    // Fallback to connection info (if available)
    return (c.req.raw as unknown as { connection?: { remoteAddress?: string } })?.connection?.remoteAddress || 'unknown';
}

/**
 * Create a rate limiter middleware
 */
export function rateLimiter(config: RateLimitConfig) {
    const { windowMs, maxRequests, keyGenerator = getClientIP } = config;

    return createMiddleware(async (c, next) => {
        // Lazy cleanup instead of setInterval (Cloudflare Workers compatible)
        maybeCleanup();

        const key = keyGenerator(c);
        const now = Date.now();

        let entry = store.get(key);

        if (!entry || entry.resetAt < now) {
            // New window
            entry = { count: 1, resetAt: now + windowMs };
            store.set(key, entry);
        } else {
            entry.count++;
        }

        // Set rate limit headers
        const remaining = Math.max(0, maxRequests - entry.count);
        const reset = Math.ceil(entry.resetAt / 1000);

        c.header('X-RateLimit-Limit', String(maxRequests));
        c.header('X-RateLimit-Remaining', String(remaining));
        c.header('X-RateLimit-Reset', String(reset));

        if (entry.count > maxRequests) {
            const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
            c.header('Retry-After', String(retryAfter));
            throw new HTTPException(429, {
                message: `Too many requests. Please try again in ${retryAfter} seconds.`
            });
        }

        return next();
    });
}

/**
 * Pre-configured rate limiters
 */
export const standardRateLimiter = rateLimiter({
    windowMs: 60 * 1000,  // 1 minute
    maxRequests: 100,     // 100 requests per minute
});

export const strictRateLimiter = rateLimiter({
    windowMs: 60 * 1000,  // 1 minute
    maxRequests: 10,      // 10 requests per minute (for sensitive endpoints)
});

export const authRateLimiter = rateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5,           // 5 attempts per 15 minutes (for login/register)
});

export const aiRateLimiter = rateLimiter({
    windowMs: 60 * 1000,  // 1 minute
    maxRequests: 20,      // 20 AI calls per minute (generous for development)
});
