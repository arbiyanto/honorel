import { Command } from '../Command';
import { IndexGenerator } from '../helpers';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Create a new Migration
 * 
 * Usage: bun hon make:migration create_users_table
 */
export class MakeMigrationCommand extends Command {
    signature = 'make:migration {name}';
    description = 'Create a new database migration';

    async handle(args: string[]): Promise<void> {
        const name = args[0];
        
        if (!name) {
            this.error('Please provide a migration name.');
            this.line('Usage: bun hon make:migration create_users_table');
            return;
        }

        const timestamp = this.timestamp();
        const className = this.toPascalCase(name);
        const fileName = `${timestamp}_${name}.ts`;
        const targetDir = path.join(process.cwd(), 'src', 'database', 'migrations');
        const targetPath = path.join(targetDir, fileName);

        // Ensure directory exists
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        // Detect table name from migration name
        let tableName = 'table_name';
        let isCreate = false;
        
        if (name.startsWith('create_') && name.endsWith('_table')) {
            tableName = name.replace('create_', '').replace('_table', '');
            isCreate = true;
        } else if (name.startsWith('add_') && name.includes('_to_')) {
            const match = name.match(/add_.*_to_(.*)_table/);
            if (match) tableName = match[1];
        } else if (name.startsWith('drop_') && name.endsWith('_table')) {
            tableName = name.replace('drop_', '').replace('_table', '');
        }

        // Generate content
        let content: string;
        
        if (isCreate) {
            content = `import { Migration, Schema } from 'honorel';

/**
 * ${className}
 */
export default class ${className} extends Migration {
    async up(): Promise<void> {
        await this.createTable('${tableName}', (table) => {
            table.id();
            table.string('name');
            table.timestamps();
        });
    }

    async down(): Promise<void> {
        await this.dropTable('${tableName}');
    }
}
`;
        } else {
            content = `import { Migration, Schema } from 'honorel';

/**
 * ${className}
 */
export default class ${className} extends Migration {
    async up(): Promise<void> {
        await this.table('${tableName}', (table) => {
            // Add your schema changes here
        });
    }

    async down(): Promise<void> {
        await this.table('${tableName}', (table) => {
            // Reverse your schema changes here
        });
    }
}
`;
        }

        fs.writeFileSync(targetPath, content);
        
        // Auto-regenerate migrations index
        IndexGenerator.regenerate(targetDir, 'migrations');
        
        this.info(`Migration created: src/database/migrations/${fileName}`);
    }
}
