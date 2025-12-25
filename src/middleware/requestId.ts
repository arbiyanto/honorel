/**
 * Request ID Middleware
 * Adds a unique request ID for tracing and logging
 */

import { createMiddleware } from 'hono/factory';

/**
 * Generate a unique request ID
 */
function generateRequestId(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 10);
    return `${timestamp}-${randomPart}`;
}

/**
 * Request ID middleware
 */
export const requestId = createMiddleware(async (c, next) => {
    // Check if request already has an ID (from upstream proxy)
    let id = c.req.header('X-Request-ID');

    if (!id) {
        id = generateRequestId();
    }

    // Set on context for use in handlers
    c.set('requestId', id);

    // Add to response headers
    c.header('X-Request-ID', id);

    return next();
});

// Extend Hono context types
declare module 'hono' {
    interface ContextVariableMap {
        requestId: string;
    }
}
