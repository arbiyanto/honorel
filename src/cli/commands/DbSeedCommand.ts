import { Command } from '../Command';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Run database seeders
 * 
 * Usage: bun hon db:seed
 * Usage: bun hon db:seed --class=UserSeeder
 */
export class DbSeedCommand extends Command {
    signature = 'db:seed';
    description = 'Seed the database with records';

    async handle(_args: string[], options: Record<string, string | boolean>): Promise<void> {
        this.line('\n\x1b[33mSeeding database...\x1b[0m\n');

        const seedersPath = path.join(process.cwd(), 'src', 'database', 'seeders');

        if (!fs.existsSync(seedersPath)) {
            this.error('No seeders directory found at src/database/seeders');
            return;
        }

        try {
            // Check if specific seeder is requested
            const specificClass = options.class as string;

            if (specificClass) {
                // Run specific seeder
                const seederPath = path.join(seedersPath, `${specificClass}.ts`);
                
                if (!fs.existsSync(seederPath)) {
                    this.error(`Seeder not found: ${specificClass}`);
                    return;
                }

                const seederModule = await import(seederPath);
                const SeederClass = seederModule[specificClass] || seederModule.default;

                if (!SeederClass) {
                    this.error(`Could not find seeder class in ${specificClass}.ts`);
                    return;
                }

                const seeder = new SeederClass();
                await seeder.run();
                this.info(`✅ Seeded: ${specificClass}`);
            } else {
                // Run DatabaseSeeder
                const databaseSeederPath = path.join(seedersPath, 'DatabaseSeeder.ts');
                
                if (!fs.existsSync(databaseSeederPath)) {
                    this.error('DatabaseSeeder not found at src/database/seeders/DatabaseSeeder.ts');
                    this.line('Create one with: bun hon make:seeder DatabaseSeeder');
                    return;
                }

                const seederModule = await import(databaseSeederPath);
                const DatabaseSeeder = seederModule.DatabaseSeeder || seederModule.default;

                if (!DatabaseSeeder) {
                    this.error('Could not find DatabaseSeeder class');
                    return;
                }

                const seeder = new DatabaseSeeder();
                await seeder.run();
                this.info('\n✅ Database seeding completed');
            }
        } catch (error: any) {
            this.error(`Seeding failed: ${error.message}`);
            console.error(error);
        }
    }
}
