/**
 * Migration Runner
 * Tracks and executes migrations
 */
import * as fs from 'fs';
import * as path from 'path';
import { sql } from 'drizzle-orm';
import { Migration } from './Migration';

export class MigrationRunner {
    private db: any;
    private migrationsPath: string;

    constructor(db: any, migrationsPath: string = 'src/database/migrations') {
        this.db = db;
        this.migrationsPath = path.join(process.cwd(), migrationsPath);
    }

    /**
     * Ensure migrations table exists
     */
    async ensureMigrationsTable(): Promise<void> {
        await this.db.execute(`
            CREATE TABLE IF NOT EXISTS migrations (
                id SERIAL PRIMARY KEY,
                migration VARCHAR(255) NOT NULL,
                batch INTEGER NOT NULL,
                executed_at TIMESTAMP DEFAULT NOW()
            )
        `);
    }

    /**
     * Get all ran migrations
     */
    async getRanMigrations(): Promise<string[]> {
        try {
            const result = await this.db.execute('SELECT migration FROM migrations ORDER BY migration');
            return result.map((r: any) => r.migration);
        } catch {
            return [];
        }
    }

    /**
     * Get current batch number
     */
    async getCurrentBatch(): Promise<number> {
        try {
            const result = await this.db.execute('SELECT MAX(batch) as batch FROM migrations');
            return (result[0]?.batch ?? 0);
        } catch {
            return 0;
        }
    }

    /**
     * Get all migration files
     */
    getMigrationFiles(): string[] {
        if (!fs.existsSync(this.migrationsPath)) {
            return [];
        }

        return fs.readdirSync(this.migrationsPath)
            .filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts'))
            .sort();
    }

    /**
     * Get pending migrations
     */
    async getPendingMigrations(): Promise<string[]> {
        const ran = await this.getRanMigrations();
        const all = this.getMigrationFiles();
        
        return all.filter(f => !ran.includes(f.replace('.ts', '')));
    }

    /**
     * Run all pending migrations
     */
    async migrate(): Promise<string[]> {
        await this.ensureMigrationsTable();

        const pending = await this.getPendingMigrations();
        
        if (pending.length === 0) {
            return [];
        }

        const batch = (await this.getCurrentBatch()) + 1;
        const migrated: string[] = [];

        for (const file of pending) {
            const migrationPath = path.join(this.migrationsPath, file);
            const migrationModule = await import(migrationPath);
            const MigrationClass = migrationModule.default;

            if (!MigrationClass) {
                throw new Error(`Migration ${file} does not export a default class`);
            }

            const migration: Migration = new MigrationClass(this.db);
            
            console.log(`  Migrating: ${file}`);
            await migration.up();

            const migrationName = file.replace('.ts', '');
            await this.db.execute(
                sql`INSERT INTO migrations (migration, batch) VALUES (${migrationName}, ${batch})`
            );

            migrated.push(file);
            console.log(`  \x1b[32m✓\x1b[0m Migrated: ${file}`);
        }

        return migrated;
    }

    /**
     * Rollback last batch of migrations
     */
    async rollback(): Promise<string[]> {
        await this.ensureMigrationsTable();

        const batch = await this.getCurrentBatch();
        
        if (batch === 0) {
            return [];
        }

        const result = await this.db.execute(
            sql`SELECT migration FROM migrations WHERE batch = ${batch} ORDER BY migration DESC`
        );

        const toRollback: string[] = result.map((r: any) => r.migration);
        const rolledBack: string[] = [];

        for (const name of toRollback) {
            const file = `${name}.ts`;
            const migrationPath = path.join(this.migrationsPath, file);

            if (!fs.existsSync(migrationPath)) {
                console.log(`  \x1b[33m⚠\x1b[0m Migration file not found: ${file}`);
                continue;
            }

            const migrationModule = await import(migrationPath);
            const MigrationClass = migrationModule.default;
            const migration: Migration = new MigrationClass(this.db);

            console.log(`  Rolling back: ${file}`);
            await migration.down();

            await this.db.execute(
                sql`DELETE FROM migrations WHERE migration = ${name}`
            );

            rolledBack.push(file);
            console.log(`  \x1b[32m✓\x1b[0m Rolled back: ${file}`);
        }

        return rolledBack;
    }

    /**
     * Rollback all migrations
     */
    async reset(): Promise<string[]> {
        const allRolledBack: string[] = [];
        
        let batch = await this.getCurrentBatch();
        while (batch > 0) {
            const rolledBack = await this.rollback();
            allRolledBack.push(...rolledBack);
            batch = await this.getCurrentBatch();
        }

        return allRolledBack;
    }

    /**
     * Drop all tables and re-run all migrations
     */
    async fresh(): Promise<string[]> {
        // Drop all tables
        const tables = await this.db.execute(`
            SELECT tablename FROM pg_tables 
            WHERE schemaname = 'public'
        `);

        for (const { tablename } of tables) {
            await this.db.execute(`DROP TABLE IF EXISTS "${tablename}" CASCADE`);
        }

        console.log('  \x1b[33mDropped all tables\x1b[0m');

        // Re-run all migrations
        return await this.migrate();
    }

    /**
     * Get migration status
     */
    async status(): Promise<{ migration: string; ran: boolean; batch: number | null }[]> {
        await this.ensureMigrationsTable();

        const ran = await this.db.execute('SELECT migration, batch FROM migrations ORDER BY migration');
        const ranMap = new Map<string, number>(ran.map((r: any) => [r.migration, r.batch as number]));
        const all = this.getMigrationFiles();

        return all.map(file => {
            const name = file.replace('.ts', '');
            return {
                migration: name,
                ran: ranMap.has(name),
                batch: ranMap.get(name) ?? null,
            };
        });
    }
}
