/**
 * Authentication Middleware
 * Validates session tokens or API tokens from requests
 */

import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { validateSession, validateApiToken } from './AuthManager';
import type { AuthUser } from './types';

/**
 * Extract all values for a given cookie name from the Cookie header.
 * Browsers can send duplicate cookies (e.g. after account switch),
 * and getCookie() only returns the first. This tries them all.
 */
function getAllCookieValues(c: { req: { header: (name: string) => string | undefined } }, name: string): string[] {
    const header = c.req.header('Cookie');
    if (!header) return [];
    const values: string[] = [];
    for (const part of header.split(';')) {
        const trimmed = part.trim();
        if (trimmed.startsWith(`${name}=`)) {
            values.push(trimmed.slice(name.length + 1));
        }
    }
    return values;
}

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

    // Try session cookies (may be duplicated after account switch)
    const sessionTokens = getAllCookieValues(c, 'session_token');
    for (const token of sessionTokens) {
        const user = await validateSession(token);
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

    // Try session cookies if no API token
    if (!c.get('user')) {
        const sessionTokens = getAllCookieValues(c, 'session_token');
        for (const token of sessionTokens) {
            const user = await validateSession(token);
            if (user) {
                c.set('user', user);
                c.set('abilities', ['*']);
                c.set('authType', 'session');
                break;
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
