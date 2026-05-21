/**
 * CSRF Protection Middleware
 * Protects against Cross-Site Request Forgery attacks
 * Uses double-submit cookie pattern with sliding expiry
 */
import { createMiddleware } from 'hono/factory';
import { getCookie, setCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';

const CSRF_COOKIE = 'csrf_token';
const CSRF_HEADER = 'X-CSRF-TOKEN';
const TOKEN_EXPIRY_SECONDS = 2 * 60 * 60; // 2 hours

function generateCsrfToken(): string {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

/** Single source of truth for cookie options */
function setCsrfCookie(c: Context, token: string): void {
    setCookie(c, CSRF_COOKIE, token, {
        httpOnly: false, // Must be readable by JS for double-submit pattern
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: TOKEN_EXPIRY_SECONDS,
        path: '/',
    });
}

export const csrf = createMiddleware(async (c, next) => {
    const method = c.req.method.toUpperCase();

    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const token = getCookie(c, CSRF_COOKIE) ?? generateCsrfToken();
        // Always rewrite — resets maxAge on each GET (sliding expiry)
        setCsrfCookie(c, token);
        return next();
    }

    // Bearer token requests are CSRF-immune
    const authHeader = c.req.header('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
        return next();
    }

    const cookieToken = getCookie(c, CSRF_COOKIE);
    const headerToken = c.req.header(CSRF_HEADER);

    // Distinguish expiry from genuine mismatch
    if (!cookieToken || !headerToken) {
        throw new HTTPException(419, { message: 'CSRF token expired or missing' });
    }

    if (cookieToken !== headerToken) {
        throw new HTTPException(403, { message: 'CSRF token mismatch' });
    }

    // Slide the expiry on successful mutation too
    setCsrfCookie(c, cookieToken);
    return next();
});

export function getCsrfTokenHandler(c: Context) {
    const token = getCookie(c, CSRF_COOKIE) ?? generateCsrfToken();
    setCsrfCookie(c, token); // Always resets maxAge
    return c.json({ csrfToken: token });
}
