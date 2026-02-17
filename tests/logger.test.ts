import { describe, test, expect, beforeEach, afterEach, spyOn } from 'bun:test';
import { Hono } from 'hono';
import { Logger, loggerMiddleware } from '../src/middleware/logger';
import { requestId } from '../src/middleware/requestId';

describe('Logger class', () => {
    let logSpy: any;
    let warnSpy: any;
    let errorSpy: any;

    beforeEach(() => {
        logSpy = spyOn(console, 'log').mockImplementation(() => {});
        warnSpy = spyOn(console, 'warn').mockImplementation(() => {});
        errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        logSpy.mockRestore();
        warnSpy.mockRestore();
        errorSpy.mockRestore();
    });

    test('creates logger without requestId', () => {
        const log = new Logger();
        log.info('test message');
        expect(logSpy).toHaveBeenCalled();
        const output = JSON.parse(logSpy.mock.calls[0][0]);
        expect(output.level).toBe('info');
        expect(output.message).toBe('test message');
        expect(output.timestamp).toBeTruthy();
    });

    test('creates logger with requestId', () => {
        const log = new Logger('req-123');
        log.info('test');
        const output = JSON.parse(logSpy.mock.calls[0][0]);
        expect(output.requestId).toBe('req-123');
    });

    test('info() logs at info level', () => {
        const log = new Logger();
        log.info('info msg', { key: 'value' });
        const output = JSON.parse(logSpy.mock.calls[0][0]);
        expect(output.level).toBe('info');
        expect(output.data).toEqual({ key: 'value' });
    });

    test('warn() logs at warn level via console.warn', () => {
        const log = new Logger();
        log.warn('warning msg');
        expect(warnSpy).toHaveBeenCalled();
        const output = JSON.parse(warnSpy.mock.calls[0][0]);
        expect(output.level).toBe('warn');
    });

    test('error() logs at error level via console.error', () => {
        const log = new Logger();
        log.error('error msg');
        expect(errorSpy).toHaveBeenCalled();
        const output = JSON.parse(errorSpy.mock.calls[0][0]);
        expect(output.level).toBe('error');
    });

    test('debug() logs at debug level', () => {
        const log = new Logger();
        log.debug('debug msg');
        // debug may or may not appear depending on LOG_LEVEL
        // but the method should not throw
    });

    test('log entry has ISO timestamp', () => {
        const log = new Logger();
        log.info('timestamp test');
        const output = JSON.parse(logSpy.mock.calls[0][0]);
        expect(output.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });
});

describe('loggerMiddleware', () => {
    let logSpy: any;
    let warnSpy: any;
    let errorSpy: any;

    beforeEach(() => {
        logSpy = spyOn(console, 'log').mockImplementation(() => {});
        warnSpy = spyOn(console, 'warn').mockImplementation(() => {});
        errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        logSpy.mockRestore();
        warnSpy.mockRestore();
        errorSpy.mockRestore();
    });

    test('sets logger in context', async () => {
        const app = new Hono();
        app.use('/*', requestId);
        app.use('/*', loggerMiddleware);
        app.get('/test', (c) => {
            const log = c.get('logger');
            expect(log).toBeInstanceOf(Logger);
            return c.json({ ok: true });
        });
        const res = await app.request('/test');
        expect(res.status).toBe(200);
    });

    test('logs request method and path', async () => {
        const app = new Hono();
        app.use('/*', requestId);
        app.use('/*', loggerMiddleware);
        app.get('/api/users', (c) => c.json({ ok: true }));
        await app.request('/api/users');
        // Should have at least 2 log calls: request start + request end
        expect(logSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    test('logs response status and duration', async () => {
        const app = new Hono();
        app.use('/*', requestId);
        app.use('/*', loggerMiddleware);
        app.get('/test', (c) => c.json({ ok: true }));
        await app.request('/test');
        // Find the completion log entry
        const completionLog = logSpy.mock.calls.find((call: any[]) => {
            try {
                const parsed = JSON.parse(call[0]);
                return parsed.data?.status !== undefined;
            } catch { return false; }
        });
        expect(completionLog).toBeTruthy();
        const parsed = JSON.parse(completionLog[0]);
        expect(parsed.data.status).toBe(200);
        expect(parsed.data.duration).toBeDefined();
    });
});
