/**
 * ApiError - Standardized API error class
 * Provides consistent error responses across all endpoints
 */

import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export type ErrorCode =
    | 'VALIDATION_ERROR'
    | 'NOT_FOUND'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'RATE_LIMITED'
    | 'AI_GENERATION_ERROR'
    | 'INTERNAL_ERROR';

interface ApiErrorOptions {
    code: ErrorCode;
    message: string;
    status?: number;
    details?: unknown;
}

/**
 * Custom API error that produces consistent error responses
 */
export class ApiError extends HTTPException {
    public readonly code: ErrorCode;
    public readonly details?: unknown;

    constructor(options: ApiErrorOptions) {
        const status = options.status ?? getDefaultStatus(options.code);
        super(status as ContentfulStatusCode, { message: options.message });
        this.code = options.code;
        this.details = options.details;
    }

    /**
     * Convert to JSON response format
     */
    toJSON() {
        return {
            success: false,
            error: {
                code: this.code,
                message: this.message,
                ...(this.details ? { details: this.details } : {})
            },
            status: this.status
        };
    }
}

/**
 * Get default HTTP status for error code
 */
function getDefaultStatus(code: ErrorCode): number {
    switch (code) {
        case 'VALIDATION_ERROR': return 400;
        case 'NOT_FOUND': return 404;
        case 'UNAUTHORIZED': return 401;
        case 'FORBIDDEN': return 403;
        case 'RATE_LIMITED': return 429;
        case 'AI_GENERATION_ERROR': return 500;
        case 'INTERNAL_ERROR': return 500;
        default: return 500;
    }
}

/**
 * Factory functions for common errors
 */
export const Errors = {
    validation: (message: string, details?: unknown) =>
        new ApiError({ code: 'VALIDATION_ERROR', message, details }),

    notFound: (resource: string) =>
        new ApiError({ code: 'NOT_FOUND', message: `${resource} not found` }),

    unauthorized: (message = 'Unauthorized') =>
        new ApiError({ code: 'UNAUTHORIZED', message }),

    forbidden: (message = 'Forbidden') =>
        new ApiError({ code: 'FORBIDDEN', message }),

    rateLimited: (retryAfter: number) =>
        new ApiError({
            code: 'RATE_LIMITED',
            message: `Too many requests. Please try again in ${retryAfter} seconds.`
        }),

    aiError: (message: string, details?: unknown) =>
        new ApiError({ code: 'AI_GENERATION_ERROR', message, details }),

    internal: (message = 'Internal server error') =>
        new ApiError({ code: 'INTERNAL_ERROR', message }),
};
