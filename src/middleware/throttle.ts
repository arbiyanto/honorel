/**
 * Throttle Middleware - Rate Limiting
 * Laravel-style rate limiting for Hono
 * 
 * Usage:
 *   app.post('/login', throttle(5, 1), handler)  // 5 attempts per minute
 *   app.post('/register', throttle(3, 1), handler)  // 3 attempts per minute
 */

import { createMiddleware } from 'hono/factory';
import type { Context, Next } from 'hono';

interface RateLimitEntry {
    count: number;
    resetAt: number;
}

// In-memory store (can be replaced with Redis for production)
const rateLimitStore = new Map<string, RateLimitEntry>();

// Clean up expired entries periodically
setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore.entries()) {
        if (entry.resetAt < now) {
            rateLimitStore.delete(key);
        }
    }
}, 60000); // Clean every minute

/**
 * Generate rate limit key from IP and route
 */
function getRateLimitKey(c: Context, prefix?: string): string {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0] || 
               c.req.header('x-real-ip') || 
               'unknown';
    const path = c.req.path;
    return `throttle:${prefix || ''}:${ip}:${path}`;
}

/**
 * Throttle middleware factory
 * @param maxAttempts Maximum number of attempts allowed
 * @param decayMinutes Time window in minutes before reset
 * @param prefix Optional prefix for the rate limit key
 */
export function throttle(maxAttempts: number, decayMinutes: number = 1, prefix?: string) {
    return createMiddleware(async (c: Context, next: Next) => {
        const key = getRateLimitKey(c, prefix);
        const now = Date.now();
        const decayMs = decayMinutes * 60 * 1000;

        let entry = rateLimitStore.get(key);

        // Initialize or reset if expired
        if (!entry || entry.resetAt < now) {
            entry = {
                count: 0,
                resetAt: now + decayMs,
            };
        }

        // Increment count
        entry.count++;
        rateLimitStore.set(key, entry);

        // Calculate remaining
        const remaining = Math.max(0, maxAttempts - entry.count);
        const resetIn = Math.ceil((entry.resetAt - now) / 1000);

        // Set rate limit headers
        c.header('X-RateLimit-Limit', String(maxAttempts));
        c.header('X-RateLimit-Remaining', String(remaining));
        c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

        // Check if rate limit exceeded
        if (entry.count > maxAttempts) {
            c.header('Retry-After', String(resetIn));
            return c.json({
                error: 'Too Many Requests',
                message: `Rate limit exceeded. Try again in ${resetIn} seconds.`,
                retryAfter: resetIn,
            }, 429);
        }

        await next();
        return;
    });
}

/**
 * Clear rate limit for a specific key (useful after successful login)
 */
export function clearRateLimit(c: Context, prefix?: string): void {
    const key = getRateLimitKey(c, prefix);
    rateLimitStore.delete(key);
}

/**
 * Get current rate limit status
 */
export function getRateLimitStatus(c: Context, maxAttempts: number, prefix?: string): { 
    remaining: number; 
    resetIn: number; 
    isLimited: boolean;
} | null {
    const key = getRateLimitKey(c, prefix);
    const entry = rateLimitStore.get(key);
    
    if (!entry) {
        return null;
    }

    const now = Date.now();
    return {
        remaining: Math.max(0, maxAttempts - entry.count),
        resetIn: Math.ceil((entry.resetAt - now) / 1000),
        isLimited: entry.resetAt > now,
    };
}

export default throttle;
