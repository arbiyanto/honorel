import { Command } from '../Command';

/**
 * Rollback last batch of migrations
 * 
 * Usage: bun hon migrate:rollback
 */
export class MigrateRollbackCommand extends Command {
    signature = 'migrate:rollback';
    description = 'Rollback the last database migration batch';

    async handle(): Promise<void> {
        this.line('\n\x1b[33mRolling back migrations...\x1b[0m\n');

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
            const rolledBack = await runner.rollback();

            if (rolledBack.length === 0) {
                this.info('Nothing to rollback.');
            } else {
                this.line('');
                this.info(`✅ Rolled back ${rolledBack.length} migration(s)`);
            }
        } catch (error: any) {
            this.error(`Rollback failed: ${error.message}`);
        }
    }
}
