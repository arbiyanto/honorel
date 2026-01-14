import { MigrateCommand } from './MigrateCommand';

/**
 * Drop all tables and re-run all migrations
 * 
 * Usage: bun hon migrate:fresh
 */
export class MigrateFreshCommand extends MigrateCommand {
    signature = 'migrate:fresh';
    description = 'Drop all tables and re-run all migrations';

    async handle(_args: string[], options: Record<string, string | boolean>): Promise<void> {
        if (!options.force) {
            this.warn('\n⚠️  This will DROP ALL TABLES and re-run all migrations!');
            this.line('Use --force to confirm.\n');
            return;
        }

        this.line('\n\x1b[33mDropping all tables and re-running migrations...\x1b[0m\n');

        try {
            const { MigrationRunner } = await import('../../migration');
            
            let db: any;
            try {
                const dbModule = await import(process.cwd() + '/src/database');
                db = dbModule.db;
            } catch {
                this.error('Could not import database connection from src/database');
                return;
            }

            const runner = new MigrationRunner(db);
            const migrated = await runner.fresh();

            this.line('');
            this.info(`✅ Ran ${migrated.length} migration(s)`);
            
            // Auto-regenerate schema from database
            if (options['no-pull'] !== true) {
                await this.regenerateSchema();
            }
        } catch (error: any) {
            this.error(`Fresh migration failed: ${error.message}`);
        }
    }
}

