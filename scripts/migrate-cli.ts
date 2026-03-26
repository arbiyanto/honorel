#!/usr/bin/env bun
/**
 * Honorel Migration CLI
 *
 * Usage:
 *   bun run migrate-cli.ts [command] [options]
 *
 * Commands:
 *   status    Show migration status
 *   migrate   Run pending migrations
 *   rollback  Rollback last batch
 *   reset     Rollback all migrations
 *   fresh     Drop all tables and re-run migrations
 *   create    Create a new migration file
 *
 * Options:
 *   --dir     Migration directory (default: ./migrations)
 *   --table   Migrations table name (default: migrations)
 */

import { Migrator } from '../src/migrate';

const args = process.argv.slice(2);
const command = args[0] || 'status';

// Parse options
function getOption(name: string, defaultValue: string): string {
    const idx = args.indexOf(`--${name}`);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : defaultValue;
}

const migrationsDir = getOption('dir', './migrations');
const tableName = getOption('table', 'migrations');
const databaseUrl = process.env.DATABASE_URL || '';

if (!databaseUrl) {
    console.error('❌ DATABASE_URL environment variable is required');
    process.exit(1);
}

const migrator = new Migrator({
    databaseUrl,
    migrationsDir,
    tableName,
    log: (msg) => console.log(msg),
});

async function run() {
    try {
        switch (command) {
            case 'status': {
                console.log('📋 Migration Status:\n');
                const status = await migrator.status();

                if (status.length === 0) {
                    console.log('  No migrations found');
                    break;
                }

                for (const m of status) {
                    const icon = m.applied ? '✅' : '⏳';
                    const batch = m.batch ? ` [Batch: ${m.batch}]` : '';
                    console.log(`  ${icon} ${m.name}${batch}`);
                }

                const applied = status.filter(m => m.applied).length;
                const pending = status.length - applied;
                console.log(`\n  Applied: ${applied} | Pending: ${pending}`);
                break;
            }

            case 'migrate': {
                console.log('🚀 Running migrations...\n');
                await migrator.migrate();
                break;
            }

            case 'rollback': {
                console.log('🔄 Rolling back last batch...\n');
                await migrator.rollback();
                break;
            }

            case 'reset': {
                console.log('🔄 Resetting all migrations...\n');
                await migrator.reset();
                break;
            }

            case 'fresh': {
                console.log('⚠️  Fresh migration (drops all tables)...\n');
                await migrator.fresh();
                break;
            }

            case 'create': {
                const name = args[1];
                if (!name) {
                    console.error('❌ Migration name required');
                    console.log('Usage: bun run migrate-cli.ts create "migration name"');
                    process.exit(1);
                }
                const path = await migrator.create(name);
                console.log(`✅ Created: ${path}`);
                break;
            }

            default: {
                console.log(`
Honorel Migration CLI

Commands:
  status    Show migration status
  migrate   Run pending migrations
  rollback  Rollback last batch
  reset     Rollback all migrations
  fresh     Drop all tables and re-run migrations
  create    Create a new migration file

Options:
  --dir     Migration directory (default: ./migrations)
  --table   Migrations table name (default: migrations)

Examples:
  DATABASE_URL="postgres://..." bun run migrate-cli.ts status
  DATABASE_URL="postgres://..." bun run migrate-cli.ts migrate
  DATABASE_URL="postgres://..." bun run migrate-cli.ts create "add users table"
`);
            }
        }
    } catch (error: any) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    } finally {
        await migrator.disconnect();
    }
}

run();
