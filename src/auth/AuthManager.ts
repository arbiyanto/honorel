/**
 * Auth Manager - Main authentication facade
 * Database-agnostic: requires an adapter to be configured
 */

import type {
    AuthUser,
    AuthDatabaseAdapter,
} from './types';
import { hashPassword, verifyPassword, generateToken, hashToken, uuid } from '../support/crypto';

// Session duration: 7 days
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

// API token default duration: 1 year
const API_TOKEN_DURATION_MS = 365 * 24 * 60 * 60 * 1000;

// Database adapter - must be configured before using auth
let adapter: AuthDatabaseAdapter | null = null;

/**
 * Configure the auth database adapter
 */
export function configureAuth(config: { adapter: AuthDatabaseAdapter }): void {
    adapter = config.adapter;
}

/**
 * Get the configured adapter (throws if not configured)
 */
function getAdapter(): AuthDatabaseAdapter {
    if (!adapter) {
        throw new Error('Auth adapter not configured. Call configureAuth({ adapter }) first.');
    }
    return adapter;
}

/**
 * Register a new user
 */
export async function register(
    email: string,
    password: string,
    name?: string
): Promise<{ user: AuthUser; token: string }> {
    const db = getAdapter();

    // Check if user exists
    const exists = await db.checkUserExists(email);
    if (exists) {
        throw new Error('User already exists');
    }

    // Hash password and create user
    const hashedPassword = await hashPassword(password);
    const userId = uuid();

    const user = await db.createUser({
        id: userId,
        email,
        password: hashedPassword,
        name: name || null,
    });

    // Create personal team for user (if adapter supports it)
    if (db.createTeam && db.addUserToTeam) {
        const teamId = uuid();
        await db.createTeam({
            id: teamId,
            name: `${name || email}'s Team`,
            ownerId: userId,
            personalTeam: true,
        });
        await db.addUserToTeam(teamId, userId, 'owner');
    }

    // Create session and return token
    const { token } = await createSession(userId);

    return { user, token };
}



/**
 * Login helper that works with the adapter pattern
 * Adapter must provide the password hash for verification
 */
export async function loginWithCredentials(
    email: string,
    password: string,
    passwordHash: string
): Promise<{ user: AuthUser; token: string }> {
    const db = getAdapter();

    const valid = await verifyPassword(password, passwordHash);
    if (!valid) {
        throw new Error('Invalid credentials');
    }

    const user = await db.findUserByEmail(email);
    if (!user) {
        throw new Error('Invalid credentials');
    }

    const { token } = await createSession(user.id);

    return { user, token };
}

/**
 * Create a session for a user
 */
export async function createSession(
    userId: string,
    ipAddress?: string,
    userAgent?: string
): Promise<{ sessionId: string; token: string }> {
    const db = getAdapter();

    const token = generateToken(48);
    const tokenHash = await hashToken(token);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    const sessionId = uuid();

    await db.createSession({
        id: sessionId,
        userId,
        tokenHash,
        ipAddress,
        userAgent,
        expiresAt,
    });

    return { sessionId, token };
}

/**
 * Validate a session token and return the user
 */
export async function validateSession(token: string): Promise<AuthUser | null> {
    const db = getAdapter();

    const tokenHash = await hashToken(token);
    const session = await db.findSessionByTokenHash(tokenHash);

    if (!session) {
        return null;
    }

    if (session.expiresAt < new Date()) {
        return null;
    }

    // Update last active
    await db.updateSessionLastActive(session.id);

    const user = await db.findUserById(session.userId);
    return user;
}

/**
 * Logout - invalidate a session
 */
export async function logout(token: string): Promise<void> {
    const db = getAdapter();
    const tokenHash = await hashToken(token);
    await db.deleteSessionByTokenHash(tokenHash);
}

/**
 * Create an API token (Sanctum-like)
 */
export async function createApiToken(
    userId: string,
    name: string,
    abilities: string[] = ['*'],
    expiresInDays?: number
): Promise<{ tokenId: string; plainTextToken: string }> {
    const db = getAdapter();

    const token = generateToken(48);
    const tokenHash = await hashToken(token);
    const tokenId = uuid();
    const expiresAt = expiresInDays
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + API_TOKEN_DURATION_MS);

    await db.createApiToken({
        id: tokenId,
        userId,
        name,
        tokenHash,
        abilities,
        expiresAt,
    });

    return {
        tokenId,
        plainTextToken: `${tokenId}|${token}`,
    };
}

/**
 * Validate an API token
 */
export async function validateApiToken(plainTextToken: string): Promise<{ user: AuthUser; abilities: string[] } | null> {
    const db = getAdapter();

    const parts = plainTextToken.split('|');
    if (parts.length !== 2) {
        return null;
    }

    const [tokenId, token] = parts;
    const tokenHash = await hashToken(token);

    const apiToken = await db.findApiToken(tokenId, tokenHash);
    if (!apiToken) {
        return null;
    }

    // Check expiration
    if (apiToken.expiresAt && apiToken.expiresAt < new Date()) {
        return null;
    }

    // Update last used
    await db.updateApiTokenLastUsed(tokenId);

    const user = await db.findUserById(apiToken.userId);
    if (!user) {
        return null;
    }

    return {
        user,
        abilities: apiToken.abilities || ['*'],
    };
}

/**
 * Revoke an API token
 */
export async function revokeApiToken(tokenId: string): Promise<void> {
    const db = getAdapter();
    await db.deleteApiToken(tokenId);
}

/**
 * Request password reset
 */
export async function requestPasswordReset(email: string): Promise<string | null> {
    const db = getAdapter();

    const user = await db.findUserByEmail(email);
    if (!user) {
        // Don't reveal if user exists
        return null;
    }

    const token = generateToken(32);
    const tokenHash = await hashToken(token);

    await db.upsertPasswordReset(email, tokenHash);

    return token;
}

/**
 * Reset password with token
 */
export async function resetPassword(email: string, token: string, newPassword: string): Promise<boolean> {
    const db = getAdapter();

    const tokenHash = await hashToken(token);
    const reset = await db.findPasswordReset(email, tokenHash);

    if (!reset) {
        return false;
    }

    // Check if token is expired (1 hour)
    if (reset.createdAt && Date.now() - reset.createdAt.getTime() > 60 * 60 * 1000) {
        await db.deletePasswordReset(email);
        return false;
    }

    // Update password
    const hashedPassword = await hashPassword(newPassword);
    const user = await db.findUserByEmail(email);
    if (!user) {
        return false;
    }

    await db.updateUserPassword(user.id, hashedPassword);
    await db.deletePasswordReset(email);
    await db.deleteUserSessions(user.id);

    return true;
}

/**
 * Request email verification
 */
export async function requestEmailVerification(email: string): Promise<string | null> {
    const db = getAdapter();

    const user = await db.findUserByEmail(email);
    if (!user || user.emailVerifiedAt) {
        return null;
    }

    const token = generateToken(32);
    const tokenHash = await hashToken(token);

    await db.upsertEmailVerification(email, tokenHash);

    return token;
}

/**
 * Verify email with token
 */
export async function verifyEmail(email: string, token: string): Promise<boolean> {
    const db = getAdapter();

    const tokenHash = await hashToken(token);
    const verification = await db.findEmailVerification(email, tokenHash);

    if (!verification) {
        return false;
    }

    await db.markEmailVerified(email);
    await db.deleteEmailVerification(email);

    return true;
}

// Re-export types
export type { AuthUser, AuthDatabaseAdapter } from './types';
