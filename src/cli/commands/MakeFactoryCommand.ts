import { Command } from '../Command';
import { IndexGenerator } from '../helpers';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Create a new Factory
 * 
 * Usage: bun hon make:factory UserFactory
 */
export class MakeFactoryCommand extends Command {
    signature = 'make:factory {name}';
    description = 'Create a new model factory';

    async handle(args: string[]): Promise<void> {
        const name = args[0];
        
        if (!name) {
            this.error('Please provide a factory name.');
            this.line('Usage: bun hon make:factory UserFactory');
            return;
        }

        const className = this.toPascalCase(name).replace(/Factory$/, '') + 'Factory';
        const modelName = className.replace('Factory', '');
        const tableName = this.toSnakeCase(modelName) + 's';
        const fileName = `${className}.ts`;
        const targetDir = path.join(process.cwd(), 'src', 'database', 'factories');
        const targetPath = path.join(targetDir, fileName);

        // Check if file exists
        if (fs.existsSync(targetPath)) {
            this.error(`Factory already exists: ${targetPath}`);
            return;
        }

        // Ensure directory exists
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        // Generate content
        const content = `import { Factory } from 'honorel';
import { ${tableName} } from '../schema';
import { db } from '../../db';

/**
 * ${className}
 */
export class ${className} extends Factory {
    protected static db = db;
    protected static table = ${tableName};

    /**
     * Define the model's default state
     */
    definition() {
        return {
            id: this.uuid(),
            name: \`${modelName} \${this.sequence}\`,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
    }

    // ============================================
    // State Methods
    // ============================================

    // Example state:
    // asAdmin() {
    //     return this.state(attrs => ({
    //         ...attrs,
    //         role: 'admin',
    //     }));
    // }
}
`;

        fs.writeFileSync(targetPath, content);
        
        // Auto-regenerate factories index
        IndexGenerator.regenerate(targetDir, 'factories');
        
        this.info(`Factory created: src/database/factories/${fileName}`);
    }
}
