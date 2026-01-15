import { Command } from '../Command';
import { IndexGenerator } from '../helpers';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Create a new Seeder
 * 
 * Usage: bun hon make:seeder UserSeeder
 */
export class MakeSeederCommand extends Command {
    signature = 'make:seeder {name}';
    description = 'Create a new database seeder';

    async handle(args: string[]): Promise<void> {
        const name = args[0];
        
        if (!name) {
            this.error('Please provide a seeder name.');
            this.line('Usage: bun hon make:seeder UserSeeder');
            return;
        }

        const className = this.toPascalCase(name).replace(/Seeder$/, '') + 'Seeder';
        const modelName = className.replace('Seeder', '');
        const fileName = `${className}.ts`;
        const targetDir = path.join(process.cwd(), 'src', 'database', 'seeders');
        const targetPath = path.join(targetDir, fileName);

        // Check if file exists
        if (fs.existsSync(targetPath)) {
            this.error(`Seeder already exists: ${targetPath}`);
            return;
        }

        // Ensure directory exists
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        // Generate content
        const content = `import { Seeder } from 'honorel';
import { ${modelName} } from '../../models';

/**
 * ${className}
 */
export class ${className} extends Seeder {
    async run(): Promise<void> {
        this.log('Seeding ${modelName.toLowerCase()}s...');

        // Example: Create records using Model
        // await this.create(${modelName}, {
        //     id: this.uuid(),
        //     name: 'Example',
        // });

        // Example: Create multiple
        // await this.createMany(${modelName}, [
        //     { id: this.uuid(), name: 'First' },
        //     { id: this.uuid(), name: 'Second' },
        // ]);

        this.log('✅ ${className} completed');
    }
}
`;

        fs.writeFileSync(targetPath, content);
        
        // Auto-regenerate seeders index
        IndexGenerator.regenerate(targetDir, 'seeders');
        
        this.info(`Seeder created: src/database/seeders/${fileName}`);
    }
}
