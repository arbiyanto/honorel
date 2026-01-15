import { Command } from '../Command';
import { SchemaGenerator } from '../helpers';

/**
 * Run pending migrations
 * 
 * Usage: bun hon migrate
 */
export class MigrateCommand extends Command {
    signature = 'migrate';
    description = 'Run pending database migrations';

    async handle(_args: string[], options: Record<string, string | boolean>): Promise<void> {
        this.line('\n\x1b[33mRunning migrations...\x1b[0m\n');

        try {
            // Dynamic import to get the db and runner
            const { MigrationRunner } = await import('../../migration');
            
            // Try to get db from the project
            let db: any;
            try {
                const dbModule = await import(process.cwd() + '/src/database');
                db = dbModule.db;
            } catch {
                this.error('Could not import database connection from src/database');
                this.line('Make sure your database is configured correctly.');
                return;
            }

            const runner = new MigrationRunner(db);
            const migrated = await runner.migrate();

            if (migrated.length === 0) {
                this.info('Nothing to migrate.');
            } else {
                this.line('');
                this.info(`✅ Ran ${migrated.length} migration(s)`);
                
                // Auto-regenerate schema from migrations
                if (options['no-schema'] !== true) {
                    await this.regenerateSchema();
                }
            }
        } catch (error: any) {
            this.error(`Migration failed: ${error.message}`);
            if (error.stack) {
                console.error('Stack trace:', error.stack);
            }
        }
    }

    /**
     * Regenerate Drizzle schema from migrations
     */
    protected async regenerateSchema(): Promise<void> {
        this.line('\n\x1b[33mRegenerating schema from migrations...\x1b[0m');
        
        try {
            const generator = new SchemaGenerator();
            await generator.regenerate();
            this.info('✅ Schema regenerated from migrations');
        } catch (error: any) {
            this.warn(`⚠️  Schema regeneration failed: ${error.message}`);
        }
    }
}
