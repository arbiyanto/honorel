/**
 * Authentication Middleware
 * Validates session tokens or API tokens from requests
 */

import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { validateSession, validateApiToken } from './AuthManager';
import type { AuthUser } from './types';

// Extend Hono context with auth types
declare module 'hono' {
    interface ContextVariableMap {
        user: AuthUser;
        abilities: string[];
        authType: 'session' | 'api_token';
    }
}

/**
 * Auth middleware - requires authentication
 * Supports both session cookies and Bearer API tokens
 */
export const auth = createMiddleware(async (c, next) => {
    // Try Authorization header first (API tokens)
    const authHeader = c.req.header('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.slice(7);
        const result = await validateApiToken(token);

        if (result) {
            c.set('user', result.user);
            c.set('abilities', result.abilities);
            c.set('authType', 'api_token');
            return next();
        }
    }

    // Try session cookie
    const sessionToken = getCookie(c, 'session_token');
    if (sessionToken) {
        const user = await validateSession(sessionToken);

        if (user) {
            c.set('user', user);
            c.set('abilities', ['*']);
            c.set('authType', 'session');
            return next();
        }
    }

    throw new HTTPException(401, { message: 'Unauthorized' });
});

/**
 * Optional auth middleware - attaches user if authenticated, but doesn't require it
 */
export const optionalAuth = createMiddleware(async (c, next) => {
    // Try Authorization header first
    const authHeader = c.req.header('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.slice(7);
        const result = await validateApiToken(token);

        if (result) {
            c.set('user', result.user);
            c.set('abilities', result.abilities);
            c.set('authType', 'api_token');
        }
    }

    // Try session cookie if no API token
    if (!c.get('user')) {
        const sessionToken = getCookie(c, 'session_token');
        if (sessionToken) {
            const user = await validateSession(sessionToken);

            if (user) {
                c.set('user', user);
                c.set('abilities', ['*']);
                c.set('authType', 'session');
            }
        }
    }

    return next();
});

/**
 * Require specific abilities (for API token authorization)
 */
export function requireAbility(ability: string) {
    return createMiddleware(async (c, next) => {
        const abilities = c.get('abilities') || [];

        if (abilities.includes('*') || abilities.includes(ability)) {
            return next();
        }

        throw new HTTPException(403, { message: 'Forbidden: missing required ability' });
    });
}

/**
 * Require verified email
 */
export const requireVerifiedEmail = createMiddleware(async (c, next) => {
    const user = c.get('user');

    if (!user) {
        throw new HTTPException(401, { message: 'Unauthorized' });
    }

    if (!user.emailVerifiedAt) {
        throw new HTTPException(403, { message: 'Email not verified' });
    }

    return next();
});
