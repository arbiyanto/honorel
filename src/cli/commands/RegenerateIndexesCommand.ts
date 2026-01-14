import { Command } from '../Command';
import { IndexGenerator } from '../helpers';

/**
 * Regenerate all index.ts files
 * 
 * Usage: bun hon regenerate:indexes
 * 
 * This command regenerates index.ts files for:
 * - src/models/
 * - src/database/migrations/
 * - src/database/seeders/
 * - src/database/factories/
 */
export class RegenerateIndexesCommand extends Command {
    signature = 'regenerate:indexes';
    description = 'Regenerate all index.ts files for models, migrations, seeders, and factories';

    async handle(_args: string[]): Promise<void> {
        this.line('\n\x1b[33mRegenerating index files...\x1b[0m\n');
        
        try {
            IndexGenerator.regenerateAll();
            
            this.info('✅ All index files regenerated:');
            this.line('   - src/models/index.ts');
            this.line('   - src/database/migrations/index.ts');
            this.line('   - src/database/seeders/index.ts');
            this.line('   - src/database/factories/index.ts');
            this.line('');
        } catch (error: any) {
            this.error(`Failed to regenerate indexes: ${error.message}`);
        }
    }
}
