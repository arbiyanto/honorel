/**
 * CSRF Protection Middleware
 * Protects against Cross-Site Request Forgery attacks
 * Uses double-submit cookie pattern
 */

import { createMiddleware } from 'hono/factory';
import { getCookie, setCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';

// CSRF token cookie name
const CSRF_COOKIE = 'csrf_token';
const CSRF_HEADER = 'X-CSRF-TOKEN';

// Token expiry: 2 hours
const TOKEN_EXPIRY_MS = 2 * 60 * 60 * 1000;

/**
 * Generate a CSRF token
 */
function generateCsrfToken(): string {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * CSRF middleware - validates CSRF tokens for state-changing requests
 * Safe methods (GET, HEAD, OPTIONS) are exempt
 */
export const csrf = createMiddleware(async (c, next) => {
    const method = c.req.method.toUpperCase();

    // Safe methods don't need CSRF validation
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        // Ensure CSRF cookie exists for subsequent requests
        let token = getCookie(c, CSRF_COOKIE);
        if (!token) {
            token = generateCsrfToken();
            setCookie(c, CSRF_COOKIE, token, {
                httpOnly: false, // Must be readable by JS
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: TOKEN_EXPIRY_MS / 1000,
                path: '/',
            });
        }
        return next();
    }

    // For API requests with Bearer tokens, skip CSRF (API tokens are CSRF-immune)
    const authHeader = c.req.header('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
        return next();
    }

    // Validate CSRF token for cookie-authenticated requests
    const cookieToken = getCookie(c, CSRF_COOKIE);
    const headerToken = c.req.header(CSRF_HEADER);

    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
        throw new HTTPException(403, { message: 'CSRF token mismatch' });
    }

    return next();
});

/**
 * Get CSRF token endpoint - for SPA to fetch token
 */
export function getCsrfTokenHandler(c: Context) {
    let token = getCookie(c, CSRF_COOKIE);
    if (!token) {
        token = generateCsrfToken();
        setCookie(c, CSRF_COOKIE, token, {
            httpOnly: false,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: TOKEN_EXPIRY_MS / 1000,
            path: '/',
        });
    }
    return c.json({ csrfToken: token });
}
