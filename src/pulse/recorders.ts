/**
 * Pulse Recorders
 * Middleware for capturing metrics
 */

import { Pulse } from './PulseManager';
import type { MiddlewareHandler } from 'hono';

/**
 * Performance Recorder Middleware
 * Tracks request duration and status
 */
export const pulsePerformance = (): MiddlewareHandler => {
    return async (c, next) => {
        if (!Pulse.isEnabled()) {
            await next();
            return;
        }

        const start = Date.now();
        await next();
        const duration = Date.now() - start;

        // Try to get user ID if available in context (Auth middleware)
        const user = c.get('user');

        Pulse.recordRequest({
            id: c.req.header('x-request-id') || crypto.randomUUID(),
            method: c.req.method,
            path: c.req.path,
            statusCode: c.res.status,
            duration,
            timestamp: Date.now(),
            user: user ? { id: user.id, email: user.email } : undefined,
        });
    };
};

/**
 * Exception Recorder Helper
 * Use this in your global error handler
 */
export const recordPulseException = (err: Error, c?: any) => {
    if (!Pulse.isEnabled()) return;

    let requestData;
    if (c) {
        const user = c.get('user');
        requestData = {
            method: c.req.method,
            path: c.req.path,
            user: user ? { id: user.id } : undefined,
        };
    }

    Pulse.recordException(err, requestData as any);
};
