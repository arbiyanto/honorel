import { describe, test, expect } from 'bun:test';
import { uuid, ApiError, Errors } from '../src/support';
import type { ErrorCode } from '../src/support/ApiError';
import { HTTPException } from 'hono/http-exception';

describe('uuid', () => {
    test('generates a valid UUID v4 string', () => {
        const id = uuid();
        expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    test('generates unique values each time', () => {
        const ids = new Set(Array.from({ length: 100 }, () => uuid()));
        expect(ids.size).toBe(100);
    });

    test('returns a string type', () => {
        expect(typeof uuid()).toBe('string');
    });
});

describe('ApiError', () => {
    test('creates error with all options', () => {
        const err = new ApiError({
            code: 'VALIDATION_ERROR',
            message: 'Invalid input',
            status: 422,
            details: { field: 'email' },
        });
        expect(err).toBeInstanceOf(ApiError);
        expect(err.code).toBe('VALIDATION_ERROR');
        expect(err.message).toBe('Invalid input');
        expect(err.status).toBe(422);
        expect(err.details).toEqual({ field: 'email' });
    });

    test('uses default status for each error code', () => {
        const defaults: Record<ErrorCode, number> = {
            VALIDATION_ERROR: 400,
            NOT_FOUND: 404,
            UNAUTHORIZED: 401,
            FORBIDDEN: 403,
            RATE_LIMITED: 429,
            AI_GENERATION_ERROR: 500,
            INTERNAL_ERROR: 500,
        };
        for (const [code, expectedStatus] of Object.entries(defaults)) {
            const err = new ApiError({ code: code as ErrorCode, message: 'test' });
            expect(err.status).toBe(expectedStatus);
        }
    });

    test('toJSON returns correct structure', () => {
        const err = new ApiError({
            code: 'NOT_FOUND',
            message: 'User not found',
        });
        const json = err.toJSON();
        expect(json).toEqual({
            success: false,
            error: { code: 'NOT_FOUND', message: 'User not found' },
            status: 404,
        });
    });

    test('toJSON includes details when present', () => {
        const err = new ApiError({
            code: 'VALIDATION_ERROR',
            message: 'Bad data',
            details: ['field1', 'field2'],
        });
        const json = err.toJSON();
        expect(json.error.details).toEqual(['field1', 'field2']);
    });

    test('toJSON omits details when not present', () => {
        const err = new ApiError({ code: 'INTERNAL_ERROR', message: 'fail' });
        const json = err.toJSON();
        expect(json.error).not.toHaveProperty('details');
    });

    test('extends HTTPException', () => {
        const err = new ApiError({ code: 'FORBIDDEN', message: 'nope' });
        expect(err).toBeInstanceOf(HTTPException);
    });
});

describe('Errors factory', () => {
    test('Errors.validation creates VALIDATION_ERROR', () => {
        const err = Errors.validation('Bad email', { field: 'email' });
        expect(err).toBeInstanceOf(ApiError);
        expect(err.code).toBe('VALIDATION_ERROR');
        expect(err.status).toBe(400);
        expect(err.message).toBe('Bad email');
        expect(err.details).toEqual({ field: 'email' });
    });

    test('Errors.notFound creates NOT_FOUND with resource name', () => {
        const err = Errors.notFound('Invoice');
        expect(err.code).toBe('NOT_FOUND');
        expect(err.status).toBe(404);
        expect(err.message).toBe('Invoice not found');
    });

    test('Errors.unauthorized creates UNAUTHORIZED with default message', () => {
        const err = Errors.unauthorized();
        expect(err.code).toBe('UNAUTHORIZED');
        expect(err.status).toBe(401);
        expect(err.message).toBe('Unauthorized');
    });

    test('Errors.unauthorized accepts custom message', () => {
        const err = Errors.unauthorized('Token expired');
        expect(err.message).toBe('Token expired');
    });

    test('Errors.forbidden creates FORBIDDEN with default message', () => {
        const err = Errors.forbidden();
        expect(err.code).toBe('FORBIDDEN');
        expect(err.status).toBe(403);
        expect(err.message).toBe('Forbidden');
    });

    test('Errors.rateLimited creates RATE_LIMITED with retry info', () => {
        const err = Errors.rateLimited(30);
        expect(err.code).toBe('RATE_LIMITED');
        expect(err.status).toBe(429);
        expect(err.message).toContain('30 seconds');
    });

    test('Errors.aiError creates AI_GENERATION_ERROR', () => {
        const err = Errors.aiError('Model failed', { model: 'gpt-4' });
        expect(err.code).toBe('AI_GENERATION_ERROR');
        expect(err.status).toBe(500);
        expect(err.details).toEqual({ model: 'gpt-4' });
    });

    test('Errors.internal creates INTERNAL_ERROR with default message', () => {
        const err = Errors.internal();
        expect(err.code).toBe('INTERNAL_ERROR');
        expect(err.status).toBe(500);
        expect(err.message).toBe('Internal server error');
    });
});
