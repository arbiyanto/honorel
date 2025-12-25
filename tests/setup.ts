import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { DrizzleAuthAdapter, configureAuth } from '../src';
import * as schema from './schema';

export function createTestDb() {
    const sqlite = new Database(':memory:');
    const db = drizzle(sqlite, { schema });

    // Enable foreign keys
    sqlite.run('PRAGMA foreign_keys = ON');

    // Create tables
    sqlite.run(`
        CREATE TABLE users (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            name TEXT,
            email_verified_at INTEGER,
            created_at INTEGER,
            updated_at INTEGER
        )
    `);

    sqlite.run(`
        CREATE TABLE sessions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            ip_address TEXT,
            user_agent TEXT,
            last_active_at INTEGER,
            expires_at INTEGER NOT NULL,
            created_at INTEGER
        )
    `);

    sqlite.run(`
        CREATE TABLE api_tokens (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            abilities TEXT DEFAULT '["*"]',
            last_used_at INTEGER,
            expires_at INTEGER,
            created_at INTEGER
        )
    `);

    sqlite.run(`
        CREATE TABLE password_resets (
            email TEXT PRIMARY KEY,
            token_hash TEXT NOT NULL,
            created_at INTEGER
        )
    `);

    sqlite.run(`
        CREATE TABLE email_verifications (
            email TEXT PRIMARY KEY,
            token_hash TEXT NOT NULL,
            created_at INTEGER
        )
    `);

    sqlite.run(`
        CREATE TABLE teams (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            personal_team INTEGER DEFAULT 0,
            created_at INTEGER,
            updated_at INTEGER
        )
    `);

    sqlite.run(`
        CREATE TABLE team_users (
            id TEXT PRIMARY KEY,
            team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            role TEXT NOT NULL DEFAULT 'member',
            created_at INTEGER
        )
    `);

    return { db, sqlite };
}

export function setupAuth() {
    const { db } = createTestDb();
    const adapter = new DrizzleAuthAdapter({ db, schema });
    configureAuth({ adapter });
    return { db, adapter };
}
