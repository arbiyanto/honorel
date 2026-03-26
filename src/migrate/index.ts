/**
 * Honorel Migrate - Laravel-style Database Migrations
 *
 * A safer migration system that:
 * - Tracks migrations by filename (not hash)
 * - Supports rollback by batch
 * - Prevents push/migrate desync
 * - Provides status checking
 */

import postgres from 'postgres';
import { readdirSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

// ============================================================================
// Types
// ============================================================================

export interface MigrationRecord {
    id: number;
    migration: string;
    batch: number;
    ran_at: Date;
}

export interface MigrationStatus {
    name: string;
    filename: string;
    applied: boolean;
    batch?: number;
    ran_at?: Date;
}

export interface MigrationResult {
    applied: string[];
    skipped: string[];
    pending: number;
}

export interface RollbackResult {
    rolled_back: string[];
    batch: number;
}

export interface MigratorConfig {
    /** Database connection URL */
    databaseUrl: string;
    /** Directory containing migration files */
    migrationsDir: string;
    /** Schema name for migrations table (default: 'public') */
    schema?: string;
    /** Table name for tracking migrations (default: 'migrations') */
    tableName?: string;
    /** Statement separator in SQL files (default: '--> statement-breakpoint') */
    statementSeparator?: string;
    /** Log function (default: console.log) */
    log?: (message: string) => void;
}

// ============================================================================
// Migrator Class
// ============================================================================

export class Migrator {
    private sql: ReturnType<typeof postgres> | null = null;
    private config: Required<MigratorConfig>;

    constructor(config: MigratorConfig) {
        this.config = {
            schema: 'public',
            tableName: 'migrations',
            statementSeparator: '--> statement-breakpoint',
            log: console.log,
            ...config,
        };
    }

    /**
     * Connect to the database
     */
    private async connect(): Promise<ReturnType<typeof postgres>> {
        if (!this.sql) {
            this.sql = postgres(this.config.databaseUrl, { max: 1 });
        }
        return this.sql;
    }

    /**
     * Disconnect from the database
     */
    async disconnect(): Promise<void> {
        if (this.sql) {
            await this.sql.end();
            this.sql = null;
        }
    }

    /**
     * Ensure the migrations table exists
     */
    private async ensureMigrationsTable(): Promise<void> {
        const sql = await this.connect();
        const tableName = this.config.tableName;
        const schema = this.config.schema;

        await sql.unsafe(`
            CREATE TABLE IF NOT EXISTS "${schema}"."${tableName}" (
                id SERIAL PRIMARY KEY,
                migration VARCHAR(255) NOT NULL UNIQUE,
                batch INTEGER NOT NULL,
                ran_at TIMESTAMP DEFAULT NOW()
            )
        `);
    }

    /**
     * Get the next batch number
     */
    private async getNextBatch(): Promise<number> {
        const sql = await this.connect();
        const result = await sql.unsafe(`
            SELECT COALESCE(MAX(batch), 0) + 1 as next_batch
            FROM "${this.config.schema}"."${this.config.tableName}"
        `) as [{ next_batch: number }];
        return result[0].next_batch;
    }

    /**
     * Get all applied migrations
     */
    private async getAppliedMigrations(): Promise<Map<string, MigrationRecord>> {
        const sql = await this.connect();
        const result = await sql.unsafe(`
            SELECT id, migration, batch, ran_at
            FROM "${this.config.schema}"."${this.config.tableName}"
            ORDER BY id ASC
        `) as MigrationRecord[];

        return new Map(result.map(r => [r.migration, r]));
    }

    /**
     * Get all migration files from the directory
     */
    private getMigrationFiles(): string[] {
        if (!existsSync(this.config.migrationsDir)) {
            return [];
        }

        return readdirSync(this.config.migrationsDir)
            .filter(f => f.endsWith('.sql') && !f.endsWith('.down.sql'))
            .sort();
    }

    /**
     * Execute a single SQL statement with error handling
     */
    private async executeStatement(statement: string): Promise<void> {
        const sql = await this.connect();
        const trimmed = statement.trim();
        if (trimmed) {
            await sql.unsafe(trimmed);
        }
    }

    /**
     * Run a migration file
     */
    private async runMigrationFile(filename: string, batch: number): Promise<void> {
        const sql = await this.connect();
        const filePath = join(this.config.migrationsDir, filename);
        const content = readFileSync(filePath, 'utf-8');

        // Split by statement separator
        const statements = content
            .split(this.config.statementSeparator)
            .map(s => s.trim())
            .filter(s => s.length > 0);

        // Run in transaction
        await sql.unsafe('BEGIN');

        try {
            for (const statement of statements) {
                await this.executeStatement(statement);
            }

            // Record migration
            const migrationName = filename.replace('.sql', '');
            await sql.unsafe(`
                INSERT INTO "${this.config.schema}"."${this.config.tableName}" (migration, batch)
                VALUES ('${migrationName}', ${batch})
            `);

            await sql.unsafe('COMMIT');
        } catch (error) {
            await sql.unsafe('ROLLBACK');
            throw error;
        }
    }

    // ========================================================================
    // Public API
    // ========================================================================

    /**
     * Get migration status
     */
    async status(): Promise<MigrationStatus[]> {
        await this.ensureMigrationsTable();
        const applied = await this.getAppliedMigrations();
        const files = this.getMigrationFiles();

        return files.map(filename => {
            const migrationName = filename.replace('.sql', '');
            const record = applied.get(migrationName);

            return {
                name: migrationName,
                filename,
                applied: !!record,
                batch: record?.batch,
                ran_at: record?.ran_at,
            };
        });
    }

    /**
     * Run pending migrations
     */
    async migrate(): Promise<MigrationResult> {
        await this.ensureMigrationsTable();
        const applied = await this.getAppliedMigrations();
        const files = this.getMigrationFiles();
        const batch = await this.getNextBatch();

        const result: MigrationResult = {
            applied: [],
            skipped: [],
            pending: 0,
        };

        for (const filename of files) {
            const migrationName = filename.replace('.sql', '');

            if (applied.has(migrationName)) {
                result.skipped.push(migrationName);
                continue;
            }

            result.pending++;
            this.config.log(`  🔄 Applying ${filename}...`);

            try {
                await this.runMigrationFile(filename, batch);
                result.applied.push(migrationName);
                this.config.log(`  ✅ ${filename} applied`);
            } catch (error: any) {
                this.config.log(`  ❌ Failed: ${error.message}`);
                throw error;
            }
        }

        if (result.applied.length === 0) {
            this.config.log('  ✨ No pending migrations');
        } else {
            this.config.log(`\n✨ Applied ${result.applied.length} migration(s) [Batch: ${batch}]`);
        }

        return result;
    }

    /**
     * Rollback the last batch of migrations
     */
    async rollback(): Promise<RollbackResult> {
        await this.ensureMigrationsTable();
        const sql = await this.connect();

        // Get the last batch
        const lastBatch = await sql.unsafe(`
            SELECT MAX(batch) as max_batch
            FROM "${this.config.schema}"."${this.config.tableName}"
        `) as [{ max_batch: number | null }];

        const batch = lastBatch[0].max_batch;

        if (!batch) {
            this.config.log('  Nothing to rollback');
            return { rolled_back: [], batch: 0 };
        }

        // Get migrations in this batch
        const migrations = await sql.unsafe(`
            SELECT migration FROM "${this.config.schema}"."${this.config.tableName}"
            WHERE batch = ${batch}
            ORDER BY id DESC
        `) as [{ migration: string }];

        const rolledBack: string[] = [];

        this.config.log(`  🔄 Rolling back batch ${batch}...`);

        for (const { migration } of migrations) {
            const downFile = join(
                this.config.migrationsDir,
                `${migration}.down.sql`
            );

            // Check for .down.sql file
            if (existsSync(downFile)) {
                this.config.log(`  📝 Running ${migration}.down.sql...`);
                const content = readFileSync(downFile, 'utf-8');
                const statements = content
                    .split(this.config.statementSeparator)
                    .map(s => s.trim())
                    .filter(s => s.length > 0);

                await sql.unsafe('BEGIN');
                try {
                    for (const statement of statements) {
                        await this.executeStatement(statement);
                    }
                    await sql.unsafe('COMMIT');
                } catch (error) {
                    await sql.unsafe('ROLLBACK');
                    throw error;
                }
            } else {
                this.config.log(`  ⚠️  No down file for ${migration}, removing record only`);
            }

            // Remove migration record
            await sql.unsafe(`
                DELETE FROM "${this.config.schema}"."${this.config.tableName}"
                WHERE migration = '${migration}'
            `);

            rolledBack.push(migration);
            this.config.log(`  ✅ Rolled back ${migration}`);
        }

        this.config.log(`\n✨ Rolled back ${rolledBack.length} migration(s)`);
        return { rolled_back: rolledBack, batch };
    }

    /**
     * Reset - rollback all migrations (removes records only, doesn't run down files)
     */
    async reset(): Promise<RollbackResult> {
        await this.ensureMigrationsTable();
        const sql = await this.connect();

        const migrations = await sql.unsafe(`
            SELECT migration FROM "${this.config.schema}"."${this.config.tableName}"
            ORDER BY id DESC
        `) as { migration: string }[];

        if (!migrations || migrations.length === 0) {
            this.config.log('  Nothing to reset');
            return { rolled_back: [], batch: 0 };
        }

        this.config.log('  🔄 Resetting all migrations...');
        const rolledBack: string[] = [];

        for (const { migration } of migrations) {
            // Remove migration record
            await sql.unsafe(`
                DELETE FROM "${this.config.schema}"."${this.config.tableName}"
                WHERE migration = '${migration}'
            `);
            rolledBack.push(migration);
        }

        this.config.log(`  ✅ Reset ${rolledBack.length} migration(s)`);
        return { rolled_back: rolledBack, batch: 0 };
    }

    /**
     * Fresh - drop all tables and re-run migrations
     */
    async fresh(): Promise<{ dropped: boolean; result: MigrationResult }> {
        const sql = await this.connect();

        this.config.log('  🗑️  Dropping all tables...');

        // Drop public schema and recreate
        await sql.unsafe('DROP SCHEMA IF EXISTS public CASCADE');
        await sql.unsafe('CREATE SCHEMA public');

        this.config.log('  ✅ Schema reset');

        // Run migrations
        this.config.log('\n  🚀 Running migrations...');
        const result = await this.migrate();

        return { dropped: true, result };
    }

    /**
     * Create a new migration file
     */
    async create(name: string): Promise<string> {
        const timestamp = new Date().toISOString().replace(/[-:T]/g, '').split('.')[0];
        const filename = `${timestamp}_${name.toLowerCase().replace(/\s+/g, '_')}.sql`;
        const filePath = join(this.config.migrationsDir, filename);

        // Ensure migrations directory exists
        if (!existsSync(this.config.migrationsDir)) {
            mkdirSync(this.config.migrationsDir, { recursive: true });
        }

        const template = `-- Migration: ${name}
-- Created: ${new Date().toISOString()}

-- Add your up migration here

--> statement-breakpoint

-- Add more statements as needed
`;

        writeFileSync(filePath, template);
        this.config.log(`  ✅ Created migration: ${filename}`);

        return filePath;
    }
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Create a migrator instance
 */
export function createMigrator(config: MigratorConfig): Migrator {
    return new Migrator(config);
}

/**
 * Quick migrate - run pending migrations
 */
export async function migrate(config: MigratorConfig): Promise<MigrationResult> {
    const migrator = new Migrator(config);
    try {
        return await migrator.migrate();
    } finally {
        await migrator.disconnect();
    }
}

/**
 * Quick status - get migration status
 */
export async function migrateStatus(config: MigratorConfig): Promise<MigrationStatus[]> {
    const migrator = new Migrator(config);
    try {
        return await migrator.status();
    } finally {
        await migrator.disconnect();
    }
}

/**
 * Quick rollback - rollback last batch
 */
export async function migrateRollback(config: MigratorConfig): Promise<RollbackResult> {
    const migrator = new Migrator(config);
    try {
        return await migrator.rollback();
    } finally {
        await migrator.disconnect();
    }
}

/**
 * Quick fresh - drop all and re-run
 */
export async function migrateFresh(config: MigratorConfig): Promise<{ dropped: boolean; result: MigrationResult }> {
    const migrator = new Migrator(config);
    try {
        return await migrator.fresh();
    } finally {
        await migrator.disconnect();
    }
}
