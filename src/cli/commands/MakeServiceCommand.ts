import { Command } from '../Command';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Create a new Service
 * 
 * Usage: bun hon make:service User
 */
export class MakeServiceCommand extends Command {
    signature = 'make:service {name}';
    description = 'Create a new service class';

    async handle(args: string[]): Promise<void> {
        const name = args[0];
        
        if (!name) {
            this.error('Please provide a service name.');
            this.line('Usage: bun hon make:service User');
            return;
        }

        const baseName = name.replace(/Service$/, '');
        const className = this.toPascalCase(baseName) + 'Service';
        const modelName = this.toPascalCase(baseName);
        const fileName = `${className}.ts`;
        const targetDir = path.join(process.cwd(), 'src', 'services');
        const targetPath = path.join(targetDir, fileName);

        // Check if file exists
        if (fs.existsSync(targetPath)) {
            this.error(`Service already exists: ${targetPath}`);
            return;
        }

        // Ensure directory exists
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        // Generate content
        const content = `import { ${modelName} } from '../models';

/**
 * ${className}
 * Business logic for ${modelName}
 */
export class ${className} {
    /**
     * Get all ${modelName.toLowerCase()}s
     */
    async getAll() {
        return await ${modelName}.all();
    }

    /**
     * Get ${modelName.toLowerCase()} by ID
     */
    async getById(id: string) {
        return await ${modelName}.find(id);
    }

    /**
     * Create new ${modelName.toLowerCase()}
     */
    async create(data: any) {
        return await ${modelName}.create(data);
    }

    /**
     * Update ${modelName.toLowerCase()}
     */
    async update(id: string, data: any) {
        return await ${modelName}.update(id, data);
    }

    /**
     * Delete ${modelName.toLowerCase()}
     */
    async delete(id: string) {
        await ${modelName}.destroy(id);
    }

    /**
     * Find or create ${modelName.toLowerCase()}
     */
    async findOrCreate(search: any, data?: any) {
        return await ${modelName}.firstOrCreate(search, data);
    }
}
`;

        fs.writeFileSync(targetPath, content);
        this.info(`Service created: src/services/${fileName}`);
    }
}
