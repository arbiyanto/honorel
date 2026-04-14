/**
 * Auth Types - Database adapter interface and shared types
 * Consumers must implement AuthDatabaseAdapter for their database
 */

/**
 * User representation returned by auth functions
 */
export interface AuthUser {
    id: string;
    email: string;
    name: string | null;
    emailVerifiedAt: Date | null;
    createdAt: Date | null;
}

/**
 * Session data structure
 */
export interface SessionData {
    id: string;
    userId: string;
    expiresAt: Date;
}

/**
 * API token data structure
 */
export interface ApiTokenData {
    id: string;
    userId: string;
    name: string;
    abilities: string[];
    expiresAt: Date | null;
}

// ============================================
// Database Adapter Types
// ============================================

export interface CreateUserData {
    id: string;
    email: string;
    password: string;
    name: string | null;
    /** Extra columns to pass through to the database insert (e.g. avatarUrl, emailVerifiedAt) */
    [key: string]: unknown;
}

export interface CreateSessionData {
    id: string;
    userId: string;
    tokenHash: string;
    ipAddress?: string;
    userAgent?: string;
    expiresAt: Date;
}

export interface SessionRecord {
    id: string;
    userId: string;
    expiresAt: Date;
}

export interface CreateApiTokenData {
    id: string;
    userId: string;
    name: string;
    tokenHash: string;
    abilities: string[];
    expiresAt: Date | null;
}

export interface ApiTokenRecord {
    id: string;
    userId: string;
    name: string;
    abilities: string[] | null;
    expiresAt: Date | null;
    lastUsedAt: Date | null;
    createdAt: Date | null;
}

export interface PasswordResetRecord {
    email: string;
    createdAt: Date | null;
}

export interface CreateTeamData {
    id: string;
    name: string;
    ownerId: string;
    personalTeam: boolean;
}

/**
 * Database adapter interface
 * Implement this for your specific database (Drizzle, Prisma, etc.)
 */
export interface AuthDatabaseAdapter {
    // User operations
    findUserByEmail(email: string): Promise<AuthUser | null>;
    findUserById(id: string): Promise<AuthUser | null>;
    findUserWithPassword?(email: string): Promise<{ id: string; email: string; password: string } | null>;
    createUser(data: CreateUserData): Promise<AuthUser>;
    updateUserPassword(userId: string, hashedPassword: string): Promise<void>;
    checkUserExists(email: string): Promise<boolean>;

    // Session operations
    createSession(data: CreateSessionData): Promise<void>;
    findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
    updateSessionLastActive(sessionId: string): Promise<void>;
    deleteSessionByTokenHash(tokenHash: string): Promise<void>;
    deleteUserSessions(userId: string): Promise<void>;

    // API Token operations
    createApiToken(data: CreateApiTokenData): Promise<void>;
    findApiToken(tokenId: string, tokenHash: string): Promise<ApiTokenRecord | null>;
    updateApiTokenLastUsed(tokenId: string): Promise<void>;
    deleteApiToken(tokenId: string): Promise<void>;
    listUserApiTokens(userId: string): Promise<ApiTokenRecord[]>;

    // Password reset
    upsertPasswordReset(email: string, tokenHash: string): Promise<void>;
    findPasswordReset(email: string, tokenHash: string): Promise<PasswordResetRecord | null>;
    deletePasswordReset(email: string): Promise<void>;

    // Email verification
    upsertEmailVerification(email: string, tokenHash: string): Promise<void>;
    findEmailVerification(email: string, tokenHash: string): Promise<{ email: string } | null>;
    deleteEmailVerification(email: string): Promise<void>;
    markEmailVerified(email: string): Promise<void>;

    // Teams (optional - for apps with team functionality)
    createTeam?(data: CreateTeamData): Promise<void>;
    addUserToTeam?(teamId: string, userId: string, role: string): Promise<void>;
}
