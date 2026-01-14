#!/usr/bin/env bun
/**
 * Honorel CLI - Artisan-style command line interface
 * 
 * Usage: bun hon <command> [arguments] [options]
 * 
 * Examples:
 *   bun hon list
 *   bun hon make:model User
 *   bun hon make:migration create_users_table
 *   bun hon migrate
 */

import { cli } from '../src/cli';
import {
    ListCommand,
    MakeModelCommand,
    MakeServiceCommand,
    MakeRouteCommand,
    MakeMigrationCommand,
    MakeSeederCommand,
    MakeFactoryCommand,
    MigrateCommand,
    MigrateRollbackCommand,
    MigrateStatusCommand,
    MigrateFreshCommand,
    DbSeedCommand,
    RegenerateIndexesCommand,
} from '../src/cli/commands';

// Register all commands
cli.registerMany([
    new ListCommand(),
    new MakeModelCommand(),
    new MakeServiceCommand(),
    new MakeRouteCommand(),
    new MakeMigrationCommand(),
    new MakeSeederCommand(),
    new MakeFactoryCommand(),
    new MigrateCommand(),
    new MigrateRollbackCommand(),
    new MigrateStatusCommand(),
    new MigrateFreshCommand(),
    new DbSeedCommand(),
    new RegenerateIndexesCommand(),
]);

// Run CLI with arguments (skip first two: bun and script path)
const args = process.argv.slice(2);

// Run and exit when done
(async () => {
    await cli.run(args);
    process.exit(0);
})();
