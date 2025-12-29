/**
 * Drizzle ORM Adapter for Honorel Auth
 * 
 * This adapter works with any Drizzle database (SQLite, PostgreSQL, MySQL).
 * Pass your db instance and schema tables to the constructor.
 */

import { eq, and } from 'drizzle-orm';
import type {
    AuthDatabaseAdapter,
    AuthUser,
    CreateUserData,
    CreateSessionData,
    SessionRecord,
    CreateApiTokenData,
    ApiTokenRecord,
    PasswordResetRecord,
    CreateTeamData,
} from '../types';

// Generic table types to work with any Drizzle schema
type DrizzleTable = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
};

type DrizzleDB = {
    select: () => { from: (table: DrizzleTable) => { where: (condition: unknown) => Promise<unknown[]> } };
    insert: (table: DrizzleTable) => { values: (data: unknown) => { returning: () => Promise<unknown[]>; onConflictDoUpdate: (config: unknown) => Promise<unknown> } };
    update: (table: DrizzleTable) => { set: (data: unknown) => { where: (condition: unknown) => Promise<unknown> } };
    delete: (table: DrizzleTable) => { where: (condition: unknown) => Promise<unknown> };
};

export interface DrizzleAuthSchema {
    users: DrizzleTable;
    sessions: DrizzleTable;
    apiTokens: DrizzleTable;
    passwordResets: DrizzleTable;
    emailVerifications: DrizzleTable;
    teams?: DrizzleTable;
    teamUsers?: DrizzleTable;
}

export interface DrizzleAdapterConfig {
    db: DrizzleDB;
    schema: DrizzleAuthSchema;
}

export class DrizzleAuthAdapter implements AuthDatabaseAdapter {
    private db: DrizzleDB;
    private schema: DrizzleAuthSchema;

    constructor(config: DrizzleAdapterConfig) {
        this.db = config.db;
        this.schema = config.schema;
    }

    // User operations
    async findUserByEmail(email: string): Promise<AuthUser | null> {
        const [result] = await (this.db.select().from(this.schema.users).where(eq(this.schema.users.email, email)) as Promise<any[]>);
        if (!result) return null;
        
        // Strip password
        const { password, ...user } = result;
        return user as AuthUser;
    }

    async findUserById(id: string): Promise<AuthUser | null> {
        const [result] = await (this.db.select().from(this.schema.users).where(eq(this.schema.users.id, id)) as Promise<any[]>);
        if (!result) return null;

        // Strip password
        const { password, ...user } = result;
        return user as AuthUser;
    }

    async findUserWithPassword(email: string): Promise<{ id: string; email: string; password: string } | null> {
        const [result] = await (this.db.select().from(this.schema.users).where(eq(this.schema.users.email, email)) as Promise<any[]>);
        if (!result) return null;
        return {
            id: result.id,
            email: result.email,
            password: result.password,
        };
    }

    async createUser(data: CreateUserData): Promise<AuthUser> {
        const [result] = await (this.db.insert(this.schema.users).values({
            id: data.id,
            email: data.email,
            password: data.password,
            name: data.name,
            createdAt: new Date(),
            updatedAt: new Date(),
        }) as any).returning();

        return result;
    }

    async updateUserPassword(userId: string, hashedPassword: string): Promise<void> {
        await (this.db.update(this.schema.users)
            .set({ password: hashedPassword, updatedAt: new Date() })
            .where(eq(this.schema.users.id, userId)) as any);
    }

    async checkUserExists(email: string): Promise<boolean> {
        const [result] = await (this.db.select().from(this.schema.users).where(eq(this.schema.users.email, email)) as Promise<any[]>);
        return !!result;
    }

    // Session operations
    async createSession(data: CreateSessionData): Promise<void> {
        await (this.db.insert(this.schema.sessions).values({
            id: data.id,
            userId: data.userId,
            tokenHash: data.tokenHash,
            ipAddress: data.ipAddress || null,
            userAgent: data.userAgent || null,
            expiresAt: data.expiresAt,
            lastActiveAt: new Date(),
            createdAt: new Date(),
        }) as any);
    }

    async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
        const [result] = await (this.db.select().from(this.schema.sessions).where(eq(this.schema.sessions.tokenHash, tokenHash)) as Promise<any[]>);
        if (!result) return null;

        return {
            id: result.id,
            userId: result.userId,
            expiresAt: result.expiresAt,
        };
    }

    async updateSessionLastActive(sessionId: string): Promise<void> {
        await (this.db.update(this.schema.sessions)
            .set({ lastActiveAt: new Date() })
            .where(eq(this.schema.sessions.id, sessionId)) as any);
    }

    async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
        await (this.db.delete(this.schema.sessions).where(eq(this.schema.sessions.tokenHash, tokenHash)) as any);
    }

    async deleteUserSessions(userId: string): Promise<void> {
        await (this.db.delete(this.schema.sessions).where(eq(this.schema.sessions.userId, userId)) as any);
    }

    // API Token operations
    async createApiToken(data: CreateApiTokenData): Promise<void> {
        await (this.db.insert(this.schema.apiTokens).values({
            id: data.id,
            userId: data.userId,
            name: data.name,
            tokenHash: data.tokenHash,
            abilities: data.abilities,
            expiresAt: data.expiresAt,
            createdAt: new Date(),
        }) as any);
    }

    async findApiToken(tokenId: string, tokenHash: string): Promise<ApiTokenRecord | null> {
        const [result] = await (this.db.select().from(this.schema.apiTokens)
            .where(and(eq(this.schema.apiTokens.id, tokenId), eq(this.schema.apiTokens.tokenHash, tokenHash))) as Promise<any[]>);

        return result || null;
    }

    async updateApiTokenLastUsed(tokenId: string): Promise<void> {
        await (this.db.update(this.schema.apiTokens)
            .set({ lastUsedAt: new Date() })
            .where(eq(this.schema.apiTokens.id, tokenId)) as any);
    }

    async deleteApiToken(tokenId: string): Promise<void> {
        await (this.db.delete(this.schema.apiTokens).where(eq(this.schema.apiTokens.id, tokenId)) as any);
    }

    async listUserApiTokens(userId: string): Promise<ApiTokenRecord[]> {
        return await (this.db.select().from(this.schema.apiTokens).where(eq(this.schema.apiTokens.userId, userId)) as any);
    }

    // Password reset
    async upsertPasswordReset(email: string, tokenHash: string): Promise<void> {
        await (this.db.insert(this.schema.passwordResets)
            .values({
                email,
                tokenHash,
                createdAt: new Date(),
            })
            .onConflictDoUpdate({
                target: this.schema.passwordResets.email,
                set: { tokenHash, createdAt: new Date() },
            }) as any);
    }

    async findPasswordReset(email: string, tokenHash: string): Promise<PasswordResetRecord | null> {
        const [result] = await (this.db.select().from(this.schema.passwordResets)
            .where(and(eq(this.schema.passwordResets.email, email), eq(this.schema.passwordResets.tokenHash, tokenHash))) as Promise<any[]>);
        return result || null;
    }

    async deletePasswordReset(email: string): Promise<void> {
        await (this.db.delete(this.schema.passwordResets).where(eq(this.schema.passwordResets.email, email)) as any);
    }

    // Email verification
    async upsertEmailVerification(email: string, tokenHash: string): Promise<void> {
        await (this.db.insert(this.schema.emailVerifications)
            .values({
                email,
                tokenHash,
                createdAt: new Date(),
            })
            .onConflictDoUpdate({
                target: this.schema.emailVerifications.email,
                set: { tokenHash, createdAt: new Date() },
            }) as any);
    }

    async findEmailVerification(email: string, tokenHash: string): Promise<{ email: string } | null> {
        const [result] = await (this.db.select().from(this.schema.emailVerifications)
            .where(and(eq(this.schema.emailVerifications.email, email), eq(this.schema.emailVerifications.tokenHash, tokenHash))) as Promise<any[]>);
        return result || null;
    }

    async deleteEmailVerification(email: string): Promise<void> {
        await (this.db.delete(this.schema.emailVerifications).where(eq(this.schema.emailVerifications.email, email)) as any);
    }

    async markEmailVerified(email: string): Promise<void> {
        await (this.db.update(this.schema.users)
            .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
            .where(eq(this.schema.users.email, email)) as any);
    }

    // Teams
    async createTeam(data: CreateTeamData): Promise<void> {
        if (!this.schema.teams) throw new Error('Teams table not configured');
        await (this.db.insert(this.schema.teams).values({
            id: data.id,
            name: data.name,
            ownerId: data.ownerId,
            personalTeam: data.personalTeam,
            createdAt: new Date(),
            updatedAt: new Date(),
        }) as any);
    }

    async addUserToTeam(teamId: string, userId: string, role: string): Promise<void> {
        if (!this.schema.teamUsers) throw new Error('TeamUsers table not configured');
        await (this.db.insert(this.schema.teamUsers).values({
            teamId,
            userId,
            role,
            createdAt: new Date(),
        }) as any);
    }
}
