/**
 * Structured Logger
 * JSON logging with request context
 */

import { createMiddleware } from 'hono/factory';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
    timestamp: string;
    level: LogLevel;
    requestId?: string;
    message: string;
    data?: Record<string, unknown>;
    duration?: number;
}

/**
 * Get log level from environment
 */
function getLogLevel(): LogLevel {
    const level = process.env.LOG_LEVEL?.toLowerCase() as LogLevel;
    return ['debug', 'info', 'warn', 'error'].includes(level) ? level : 'info';
}

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
};

const configuredLevel = getLogLevel();

/**
 * Check if a log level should be output
 */
function shouldLog(level: LogLevel): boolean {
    return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[configuredLevel];
}

/**
 * Format and output a log entry
 */
function outputLog(entry: LogEntry): void {
    if (!shouldLog(entry.level)) return;

    const output = JSON.stringify(entry);

    switch (entry.level) {
        case 'error':
            console.error(output);
            break;
        case 'warn':
            console.warn(output);
            break;
        default:
            console.log(output);
    }
}

/**
 * Logger instance with context
 */
export class Logger {
    private requestId?: string;

    constructor(requestId?: string) {
        this.requestId = requestId;
    }

    private log(level: LogLevel, message: string, data?: Record<string, unknown>): void {
        outputLog({
            timestamp: new Date().toISOString(),
            level,
            requestId: this.requestId,
            message,
            data,
        });
    }

    debug(message: string, data?: Record<string, unknown>): void {
        this.log('debug', message, data);
    }

    info(message: string, data?: Record<string, unknown>): void {
        this.log('info', message, data);
    }

    warn(message: string, data?: Record<string, unknown>): void {
        this.log('warn', message, data);
    }

    error(message: string, data?: Record<string, unknown>): void {
        this.log('error', message, data);
    }
}

/**
 * Global logger (without request context)
 */
export const logger = new Logger();

/**
 * Logger middleware - logs request/response with timing
 */
export const loggerMiddleware = createMiddleware(async (c, next) => {
    const start = Date.now();
    const method = c.req.method;
    const path = c.req.path;
    const requestId = c.get('requestId') || 'unknown';

    // Create contextual logger
    const log = new Logger(requestId);
    c.set('logger', log);

    // Log request
    log.info(`${method} ${path}`, {
        method,
        path,
        query: Object.fromEntries(new URL(c.req.url).searchParams),
    });

    try {
        await next();
    } finally {
        // Log response
        const duration = Date.now() - start;
        const status = c.res.status;

        const logData = { method, path, status, duration };

        if (status >= 500) {
            log.error(`${method} ${path} ${status} ${duration}ms`, logData);
        } else if (status >= 400) {
            log.warn(`${method} ${path} ${status} ${duration}ms`, logData);
        } else {
            log.info(`${method} ${path} ${status} ${duration}ms`, logData);
        }
    }
});

// Extend Hono context types
declare module 'hono' {
    interface ContextVariableMap {
        logger: Logger;
    }
}
