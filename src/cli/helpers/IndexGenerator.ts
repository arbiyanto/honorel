/**
 * IndexGenerator
 * Auto-generates index.ts files for migrations, seeders, factories, and models
 */
import * as fs from 'fs';
import * as path from 'path';

export class IndexGenerator {
    /**
     * Convert filename to PascalCase class name
     */
    private static toPascalCase(str: string): string {
        return str
            .replace(/[-_](\w)/g, (_, c) => c.toUpperCase())
            .replace(/^\w/, c => c.toUpperCase())
            .replace(/^\d+_/, ''); // Remove leading timestamp
    }

    /**
     * Regenerate index.ts for a directory
     */
    static regenerate(directory: string, type: 'migrations' | 'seeders' | 'factories' | 'models'): void {
        if (!fs.existsSync(directory)) {
            return;
        }

        const files = fs.readdirSync(directory)
            .filter(f => f.endsWith('.ts') && f !== 'index.ts' && !f.endsWith('.d.ts'))
            .sort();

        if (files.length === 0) {
            return;
        }

        // Generate header with regeneration command based on type
        const commandMap: Record<string, string> = {
            migrations: 'bun hon make:migration <name>',
            seeders: 'bun hon make:seeder <name>',
            factories: 'bun hon make:factory <name>',
            models: 'bun hon make:model <name>',
        };

        let content = `/**
 * Auto-generated index file for ${type}
 * DO NOT EDIT MANUALLY - This file is automatically regenerated
 * 
 * Regenerate by running: ${commandMap[type]}
 */

`;

        if (type === 'migrations') {
            // For migrations, export default classes
            for (const file of files) {
                const name = file.replace('.ts', '');
                const className = this.toPascalCase(name);
                content += `export { default as ${className} } from './${name}';\n`;
            }
        } else if (type === 'seeders' || type === 'factories') {
            // For seeders/factories, export named classes
            for (const file of files) {
                const name = file.replace('.ts', '');
                content += `export * from './${name}';\n`;
            }
        } else if (type === 'models') {
            // For models, export named classes with class name
            for (const file of files) {
                const name = file.replace('.ts', '');
                const className = this.toPascalCase(name);
                content += `export { ${className} } from './${name}';\n`;
            }
        }

        const indexPath = path.join(directory, 'index.ts');
        fs.writeFileSync(indexPath, content);
    }

    /**
     * Regenerate all index files in project
     */
    static regenerateAll(basePath: string = process.cwd()): void {
        const migrationsPath = path.join(basePath, 'src', 'database', 'migrations');
        const seedersPath = path.join(basePath, 'src', 'database', 'seeders');
        const factoriesPath = path.join(basePath, 'src', 'database', 'factories');
        const modelsPath = path.join(basePath, 'src', 'models');

        if (fs.existsSync(migrationsPath)) {
            this.regenerate(migrationsPath, 'migrations');
        }
        if (fs.existsSync(seedersPath)) {
            this.regenerate(seedersPath, 'seeders');
        }
        if (fs.existsSync(factoriesPath)) {
            this.regenerate(factoriesPath, 'factories');
        }
        if (fs.existsSync(modelsPath)) {
            this.regenerate(modelsPath, 'models');
        }
    }
}
