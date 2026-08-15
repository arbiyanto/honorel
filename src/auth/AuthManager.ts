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

export class AuthManager {
    private adapter: AuthDatabaseAdapter | null = null;

    /**
     * Configure the auth database adapter
     */
    configure(config: { adapter: AuthDatabaseAdapter }): void {
        this.adapter = config.adapter;
    }

    /**
     * Get the configured adapter (throws if not configured)
     */
    getAdapter(): AuthDatabaseAdapter {
        if (!this.adapter) {
            throw new Error('Auth adapter not configured. Call Auth.configure({ adapter }) first.');
        }
        return this.adapter;
    }

    /**
     * Register a new user
     */
    async register(
        email: string,
        password: string,
        name?: string
    ): Promise<{ user: AuthUser; token: string }> {
        const db = this.getAdapter();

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
        const { token } = await this.createSession(userId);

        return { user, token };
    }

    /**
     * Login helper that works with the adapter pattern
     * Adapter must provide the password hash for verification
     */
    async login(
        email: string,
        password: string
    ): Promise<{ user: AuthUser; token: string }> {
        const db = this.getAdapter();

        const userWithPassword = await db.findUserWithPassword?.(email);
        const passwordHash = userWithPassword?.password;

        if (!passwordHash) {
            throw new Error('Invalid credentials');
        }

        const valid = await verifyPassword(password, passwordHash);
        if (!valid) {
            throw new Error('Invalid credentials');
        }

        // Fetch the user without password for the return value and session creation
        const user = await db.findUserByEmail(email);
        if (!user) {
            // This case should ideally not happen if userWithPassword was found,
            // but as a safeguard.
            throw new Error('Invalid credentials');
        }

        const { token } = await this.createSession(user.id);

        return { user, token };
    }

    /**
     * Login with explicit hash (legacy/internal use)
     */
    async loginWithCredentials(
        email: string,
        password: string,
        passwordHash: string
    ): Promise<{ user: AuthUser; token: string }> {
        const db = this.getAdapter();

        const valid = await verifyPassword(password, passwordHash);
        if (!valid) {
            throw new Error('Invalid credentials');
        }

        const user = await db.findUserByEmail(email);
        if (!user) {
            throw new Error('Invalid credentials');
        }

        const { token } = await this.createSession(user.id);

        return { user, token };
    }

    /**
     * Find or create a user for social/OAuth authentication.
     * If the user doesn't exist, creates one with auto team creation (same as register).
     * Returns the user and whether they were newly created.
     *
     * App-specific checks (e.g. banned status) should be done by the caller
     * using the returned user data.
     */
    async findOrCreateUser(params: {
        email: string;
        name?: string | null;
        password?: string;
        /** Extra columns to pass through to createUser (e.g. avatarUrl, emailVerifiedAt) */
        extra?: Record<string, unknown>;
    }): Promise<{ user: AuthUser; isNewUser: boolean }> {
        const db = this.getAdapter();

        // Try to find existing user
        const existingUser = await db.findUserByEmail(params.email);
        if (existingUser) {
            return { user: existingUser, isNewUser: false };
        }

        // Create new user
        const userId = uuid();
        const user = await db.createUser({
            id: userId,
            email: params.email,
            password: params.password ?? '',
            name: params.name ?? null,
            ...(params.extra ?? {}),
        });

        // Create personal team (same as register)
        if (db.createTeam && db.addUserToTeam) {
            const teamId = uuid();
            await db.createTeam({
                id: teamId,
                name: `${params.name || params.email}'s Team`,
                ownerId: userId,
                personalTeam: true,
            });
            await db.addUserToTeam(teamId, userId, 'owner');
        }

        return { user, isNewUser: true };
    }

    /**
     * Create a session for a user
     */
    async createSession(
        userId: string,
        ipAddress?: string,
        userAgent?: string
    ): Promise<{ sessionId: string; token: string }> {
        const db = this.getAdapter();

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
    async validateSession(token: string): Promise<AuthUser | null> {
        const db = this.getAdapter();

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
    async logout(token: string): Promise<void> {
        const db = this.getAdapter();
        const tokenHash = await hashToken(token);
        await db.deleteSessionByTokenHash(tokenHash);
    }

    /**
     * Create an API token (Sanctum-like)
     */
    async createApiToken(
        userId: string,
        name: string,
        abilities: string[] = ['*'],
        expiresInDays?: number
    ): Promise<{ tokenId: string; plainTextToken: string }> {
        const db = this.getAdapter();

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
    async validateApiToken(plainTextToken: string): Promise<{ user: AuthUser; abilities: string[] } | null> {
        const db = this.getAdapter();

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
    async revokeApiToken(tokenId: string): Promise<void> {
        const db = this.getAdapter();
        await db.deleteApiToken(tokenId);
    }

    /**
     * Request password reset
     */
    async requestPasswordReset(email: string): Promise<string | null> {
        const db = this.getAdapter();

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
    async resetPassword(email: string, token: string, newPassword: string): Promise<boolean> {
        const db = this.getAdapter();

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
    async requestEmailVerification(email: string): Promise<string | null> {
        const db = this.getAdapter();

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
    async verifyEmail(email: string, token: string): Promise<boolean> {
        const db = this.getAdapter();

        const tokenHash = await hashToken(token);
        const verification = await db.findEmailVerification(email, tokenHash);

        if (!verification) {
            return false;
        }

        // Verification links expire after 24 hours — a leaked old link must
        // not stay valid forever (password resets already expire in 1 hour).
        const createdAt = verification.createdAt
            ? new Date(verification.createdAt).getTime()
            : null;
        const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
        if (createdAt !== null && Date.now() - createdAt > EMAIL_VERIFICATION_TTL_MS) {
            await db.deleteEmailVerification(email);
            return false;
        }

        await db.markEmailVerified(email);
        await db.deleteEmailVerification(email);

        return true;
    }
}

// Export singleton instance as Facade
export const Auth = new AuthManager();

// Export standalone functions for backward compatibility (proxies to Auth instance)
export const configureAuth = (config: { adapter: AuthDatabaseAdapter }) => Auth.configure(config);
export const register = (email: string, password: string, name?: string) => Auth.register(email, password, name);
export const loginWithCredentials = (email: string, password: string, passwordHash: string) => Auth.loginWithCredentials(email, password, passwordHash);
export const createSession = (userId: string, ipAddress?: string, userAgent?: string) => Auth.createSession(userId, ipAddress, userAgent);
export const validateSession = (token: string) => Auth.validateSession(token);
export const logout = (token: string) => Auth.logout(token);
export const createApiToken = (userId: string, name: string, abilities?: string[], expiresInDays?: number) => Auth.createApiToken(userId, name, abilities, expiresInDays);
export const validateApiToken = (plainTextToken: string) => Auth.validateApiToken(plainTextToken);
export const revokeApiToken = (tokenId: string) => Auth.revokeApiToken(tokenId);
export const requestPasswordReset = (email: string) => Auth.requestPasswordReset(email);
export const resetPassword = (email: string, token: string, newPassword: string) => Auth.resetPassword(email, token, newPassword);
export const requestEmailVerification = (email: string) => Auth.requestEmailVerification(email);
export const verifyEmail = (email: string, token: string) => Auth.verifyEmail(email, token);
export const findOrCreateUser = (params: Parameters<AuthManager['findOrCreateUser']>[0]) => Auth.findOrCreateUser(params);
