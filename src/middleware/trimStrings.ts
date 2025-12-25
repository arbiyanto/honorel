/**
 * Input Normalization Middleware
 * Trims string inputs and normalizes data
 */

import { createMiddleware } from 'hono/factory';
import type { Context } from 'hono';

/**
 * Recursively trim all string values in an object
 */
function trimStrings(obj: unknown): unknown {
    if (typeof obj === 'string') {
        return obj.trim();
    }

    if (Array.isArray(obj)) {
        return obj.map(trimStrings);
    }

    if (obj !== null && typeof obj === 'object') {
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(obj)) {
            result[key] = trimStrings(value);
        }
        return result;
    }

    return obj;
}

/**
 * Middleware to trim all string inputs in JSON body
 */
export const trimStringsMiddleware = createMiddleware(async (c, next) => {
    const contentType = c.req.header('content-type') || '';

    if (contentType.includes('application/json')) {
        const method = c.req.method.toUpperCase();

        // Only process requests with bodies
        if (['POST', 'PUT', 'PATCH'].includes(method)) {
            try {
                const body = await c.req.json();
                const trimmed = trimStrings(body);

                // Store normalized body for route handlers
                c.set('normalizedBody', trimmed);
            } catch {
                // If JSON parsing fails, let the route handler deal with it
            }
        }
    }

    return next();
});

/**
 * Helper to get normalized body from context
 */
export function getNormalizedBody<T>(c: Context): T | undefined {
    return c.get('normalizedBody') as T | undefined;
}

// Extend Hono context types
declare module 'hono' {
    interface ContextVariableMap {
        normalizedBody: unknown;
    }
}
