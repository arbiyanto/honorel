import { describe, test, expect, beforeEach } from 'bun:test';
import { eq } from 'drizzle-orm';
import {
    Auth
} from '../src/auth';
import { setupAuth } from './setup';
import { users, teams } from './schema';

describe('AuthManager', () => {
    let db: any;

    // Clean up before each test by creating fresh DB
    beforeEach(async () => {
        const setup = setupAuth();
        db = setup.db;
    });

    describe('register', () => {
        test('creates user with session token', async () => {
            const result = await Auth.register('test@example.com', 'password123', 'Test User');

            expect(result.user.email).toBe('test@example.com');
            expect(result.user.name).toBe('Test User');
            expect(result.token).toBeDefined();
            expect(result.token.length).toBeGreaterThan(0);
        });

        test('creates personal team for user', async () => {
            await Auth.register('team@example.com', 'password123', 'Team User');

            // Check team was created by querying directly
            const userTeams = await db.select().from(teams);
            expect(userTeams.length).toBeGreaterThan(0);
            expect(userTeams[0].personalTeam).toBe(true);
        });

        test('throws error for duplicate email', async () => {
            await Auth.register('duplicate@example.com', 'password123');

            await expect(Auth.register('duplicate@example.com', 'different')).rejects.toThrow('already');
        });
    });

    describe('login', () => {
        beforeEach(async () => {
            await Auth.register('login@example.com', 'correct-password', 'Login User');
        });

        test('returns session for valid credentials', async () => {
            // we need to fetch user first to get the hash (simulating app logic)
            // Or use the new convenience login method if implemented, but keeping to legacy test logic first
            // Actually, let's test the new Auth.login convenience method if possible, but test uses loginWithCredentials
            const user = await db.select().from(users).where(eq(users.email, 'login@example.com')).get();

            const result = await Auth.loginWithCredentials('login@example.com', 'correct-password', user.password);

            expect(result.user.email).toBe('login@example.com');
            expect(result.token).toBeDefined();
        });

        test('throws error for invalid password', async () => {
            const user = await db.select().from(users).where(eq(users.email, 'login@example.com')).get();

            await expect(Auth.loginWithCredentials('login@example.com', 'wrong-password', user.password)).rejects.toThrow('Invalid');
        });

        // Note: Non-existent user test is not applicable to loginWithCredentials directly 
        // because we wouldn't have the hash to pass in. The app layer handles user not found.
    });

    describe('sessions', () => {
        let sessionToken: string;

        beforeEach(async () => {
            const result = await Auth.register('session@example.com', 'password123');
            sessionToken = result.token;
        });

        test('validateSession returns user for valid session', async () => {
            const user = await Auth.validateSession(sessionToken);

            expect(user).not.toBeNull();
            expect(user?.email).toBe('session@example.com');
        });

        test('validateSession returns null for invalid token', async () => {
            const user = await Auth.validateSession('invalid-token');
            expect(user).toBeNull();
        });

        test('logout invalidates session', async () => {
            await Auth.logout(sessionToken);
            const user = await Auth.validateSession(sessionToken);
            expect(user).toBeNull();
        });
    });

    describe('API tokens', () => {
        let userId: string;

        beforeEach(async () => {
            const result = await Auth.register('token@example.com', 'password123');
            userId = result.user.id;
        });

        test('createApiToken returns token in id|token format', async () => {
            const result = await Auth.createApiToken(userId, 'Test Token', ['read']);

            expect(result.tokenId).toBeDefined();
            expect(result.plainTextToken).toBeDefined();
            expect(result.plainTextToken).toContain('|');
        });

        test('validateApiToken returns user for valid token', async () => {
            const { plainTextToken } = await Auth.createApiToken(userId, 'Valid Token');

            const result = await Auth.validateApiToken(plainTextToken);

            expect(result).not.toBeNull();
            expect(result?.user.id).toBe(userId);
            expect(result?.abilities).toBeDefined();
        });

        test('validateApiToken returns null for invalid token', async () => {
            const result = await Auth.validateApiToken('invalid|token');
            expect(result).toBeNull();
        });

        test('revokeApiToken removes token', async () => {
            const { tokenId, plainTextToken } = await Auth.createApiToken(userId, 'To Revoke');

            await Auth.revokeApiToken(tokenId);

            const result = await Auth.validateApiToken(plainTextToken);
            expect(result).toBeNull();
        });
    });
});
