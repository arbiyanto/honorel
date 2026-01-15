import { Command } from '../Command';
import { IndexGenerator } from '../helpers';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Create a new Model
 * 
 * Usage: bun hon make:model User
 */
export class MakeModelCommand extends Command {
    signature = 'make:model {name}';
    description = 'Create a new Eloquent model';

    async handle(args: string[]): Promise<void> {
        const name = args[0];
        
        if (!name) {
            this.error('Please provide a model name.');
            this.line('Usage: bun hon make:model User');
            return;
        }

        const className = this.toPascalCase(name);
        const tableName = this.toSnakeCase(name) + 's';
        const fileName = `${className}.ts`;
        const targetDir = path.join(process.cwd(), 'src', 'models');
        const targetPath = path.join(targetDir, fileName);

        // Check if file exists
        if (fs.existsSync(targetPath)) {
            this.error(`Model already exists: ${targetPath}`);
            return;
        }

        // Ensure directory exists
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        // Generate content
        const content = `import { BaseModel } from 'honorel';
import { ${tableName} } from '../database/schema';
import { db } from '../database';

/**
 * ${className} Model
 */
export class ${className} extends BaseModel {
    protected static table = ${tableName};
    protected static db = db;
    protected static primaryKey = 'id';
    protected static timestamps = true;

    protected static defaults = {
        // Default values for new records
    };

    protected static casts = {
        // Type casting configuration
    };

    protected static nullable = [
        // Nullable fields
    ];

    // ============================================
    // RELATIONSHIPS
    // ============================================

    // Example:
    // static get posts() {
    //     const { Post } = require('./Post');
    //     return ${className}.hasMany(Post, '${this.toSnakeCase(name)}_id');
    // }
}
`;

        fs.writeFileSync(targetPath, content);
        
        // Auto-regenerate models index
        IndexGenerator.regenerate(targetDir, 'models');
        
        this.info(`Model created: src/models/${fileName}`);
    }
}
