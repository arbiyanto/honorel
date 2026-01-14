import { Command } from '../Command';

/**
 * Show migration status
 * 
 * Usage: bun hon migrate:status
 */
export class MigrateStatusCommand extends Command {
    signature = 'migrate:status';
    description = 'Show the status of each migration';

    async handle(): Promise<void> {
        this.line('\n\x1b[33mMigration Status\x1b[0m\n');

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
            const status = await runner.status();

            if (status.length === 0) {
                this.info('No migrations found.');
                return;
            }

            const headers = ['Ran?', 'Migration', 'Batch'];
            const rows = status.map(s => [
                s.ran ? '\x1b[32mYes\x1b[0m' : '\x1b[31mNo\x1b[0m',
                s.migration,
                s.batch !== null ? String(s.batch) : '-'
            ]);

            this.table(headers, rows);
            this.line('');
        } catch (error: any) {
            this.error(`Failed to get status: ${error.message}`);
        }
    }
}
