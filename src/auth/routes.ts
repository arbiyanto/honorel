/**
 * Auth Routes
 * Handles registration, login, logout, password reset, and email verification
 * Note: These routes work with the adapter pattern - configure auth before using
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { setCookie, deleteCookie } from 'hono/cookie';
import {
    register,
    logout,
    createApiToken,
    revokeApiToken,
    requestPasswordReset,
    resetPassword,
    requestEmailVerification,
    verifyEmail,
} from './AuthManager';
import { auth } from './middleware';

// Cookie options for session
const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: 7 * 24 * 60 * 60, // 7 days
    path: '/',
};

/**
 * Create auth routes
 * Note: Login route requires a custom handler since password verification 
 * depends on your database schema. Use createAuthRoutes with a login handler.
 */
export function createAuthRoutes(options?: {
    onLogin?: (email: string, password: string) => Promise<{ user: { id: string; email: string; name: string | null; emailVerifiedAt: Date | null; createdAt: Date | null }; token: string }>;
    onListTokens?: (userId: string) => Promise<Array<{ id: string; name: string; abilities: string[] | null; lastUsedAt: Date | null; expiresAt: Date | null; createdAt: Date | null }>>;
    onVerifyTokenOwnership?: (tokenId: string, userId: string) => Promise<boolean>;
}) {
    const authRoutes = new Hono();

    // ===========================================
    // Public routes
    // ===========================================

    // Register
    authRoutes.post(
        '/register',
        zValidator('json', z.object({
            email: z.string().email(),
            password: z.string().min(8),
            name: z.string().optional(),
        })),
        async (c) => {
            const { email, password, name } = c.req.valid('json');

            try {
                const { user, token } = await register(email, password, name);

                // Set session cookie
                setCookie(c, 'session_token', token, COOKIE_OPTIONS);

                return c.json({
                    message: 'Registration successful',
                    user,
                }, 201);
            } catch (error) {
                const message = error instanceof Error ? error.message : 'Registration failed';
                return c.json({ error: message }, 400);
            }
        }
    );

    // Login (requires custom handler)
    if (options?.onLogin) {
        authRoutes.post(
            '/login',
            zValidator('json', z.object({
                email: z.string().email(),
                password: z.string(),
            })),
            async (c) => {
                const { email, password } = c.req.valid('json');

                try {
                    const { user, token } = await options.onLogin!(email, password);

                    // Set session cookie
                    setCookie(c, 'session_token', token, COOKIE_OPTIONS);

                    return c.json({
                        message: 'Login successful',
                        user,
                    });
                } catch (error) {
                    return c.json({ error: 'Invalid credentials' }, 401);
                }
            }
        );
    }

    // Request password reset
    authRoutes.post(
        '/forgot-password',
        zValidator('json', z.object({
            email: z.string().email(),
        })),
        async (c) => {
            const { email } = c.req.valid('json');

            const token = await requestPasswordReset(email);

            // Always return success (don't reveal if user exists)
            if (token) {
                console.log(`[DEV] Password reset token for ${email}: ${token}`);
            }

            return c.json({
                message: 'If your email is registered, you will receive a password reset link',
            });
        }
    );

    // Reset password
    authRoutes.post(
        '/reset-password',
        zValidator('json', z.object({
            email: z.string().email(),
            token: z.string(),
            password: z.string().min(8),
        })),
        async (c) => {
            const { email, token, password } = c.req.valid('json');

            const success = await resetPassword(email, token, password);

            if (!success) {
                return c.json({ error: 'Invalid or expired reset token' }, 400);
            }

            return c.json({ message: 'Password reset successful' });
        }
    );

    // Verify email
    authRoutes.get('/verify-email/:email/:token', async (c) => {
        const email = c.req.param('email');
        const token = c.req.param('token');

        const success = await verifyEmail(email, token);

        if (!success) {
            return c.json({ error: 'Invalid or expired verification token' }, 400);
        }

        return c.json({ message: 'Email verified successfully' });
    });

    // ===========================================
    // Protected routes (require auth)
    // ===========================================

    // Logout
    authRoutes.post('/logout', auth, async (c) => {
        const sessionToken = c.req.header('Cookie')?.match(/session_token=([^;]+)/)?.[1];

        if (sessionToken) {
            await logout(sessionToken);
        }

        deleteCookie(c, 'session_token');

        return c.json({ message: 'Logged out successfully' });
    });

    // Get current user
    authRoutes.get('/me', auth, async (c) => {
        const user = c.get('user');
        return c.json({ user });
    });

    // Request email verification
    authRoutes.post('/email/resend', auth, async (c) => {
        const user = c.get('user');

        if (user.emailVerifiedAt) {
            return c.json({ message: 'Email already verified' });
        }

        const token = await requestEmailVerification(user.email);

        if (token) {
            console.log(`[DEV] Email verification token for ${user.email}: ${token}`);
        }

        return c.json({ message: 'Verification email sent' });
    });

    // ===========================================
    // API Token management
    // ===========================================

    // List API tokens
    if (options?.onListTokens) {
        authRoutes.get('/tokens', auth, async (c) => {
            const user = c.get('user');
            const tokens = await options.onListTokens!(user.id);
            return c.json({ tokens });
        });
    }

    // Create API token
    authRoutes.post(
        '/tokens',
        auth,
        zValidator('json', z.object({
            name: z.string().min(1).max(255),
            abilities: z.array(z.string()).optional(),
            expiresInDays: z.number().positive().optional(),
        })),
        async (c) => {
            const user = c.get('user');
            const { name, abilities, expiresInDays } = c.req.valid('json');

            const { tokenId, plainTextToken } = await createApiToken(
                user.id,
                name,
                abilities || ['*'],
                expiresInDays
            );

            return c.json({
                message: 'Token created',
                tokenId,
                plainTextToken,
                warning: 'Store this token securely. It will not be shown again.',
            }, 201);
        }
    );

    // Revoke API token
    if (options?.onVerifyTokenOwnership) {
        authRoutes.delete('/tokens/:id', auth, async (c) => {
            const user = c.get('user');
            const tokenId = c.req.param('id');

            const isOwner = await options.onVerifyTokenOwnership!(tokenId, user.id);
            if (!isOwner) {
                return c.json({ error: 'Token not found' }, 404);
            }

            await revokeApiToken(tokenId);

            return c.json({ message: 'Token revoked' });
        });
    }

    return authRoutes;
}

// Export a default instance for simple usage
export const authRoutes = createAuthRoutes();
