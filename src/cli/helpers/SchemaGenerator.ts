/**
 * SchemaGenerator
 * Generates Drizzle schema.ts from migration files
 * 
 * This makes migrations the single source of truth for database structure,
 * similar to Laravel's approach.
 */
import * as fs from 'fs';
import * as path from 'path';

interface ColumnInfo {
    name: string;
    type: string;
    nullable: boolean;
    default: string | null;
    unique: boolean;
    primaryKey: boolean;
    references: { table: string; column: string } | null;
}

interface TableInfo {
    name: string;
    columns: ColumnInfo[];
}

export class SchemaGenerator {
    private migrationsPath: string;
    private schemaPath: string;

    constructor(basePath: string = process.cwd()) {
        this.migrationsPath = path.join(basePath, 'src', 'database', 'migrations');
        this.schemaPath = path.join(basePath, 'src', 'database', 'schema');
    }

    /**
     * Parse migration files and extract table definitions
     */
    private async parseMigrations(): Promise<Map<string, TableInfo>> {
        const tables = new Map<string, TableInfo>();
        
        if (!fs.existsSync(this.migrationsPath)) {
            return tables;
        }

        const files = fs.readdirSync(this.migrationsPath)
            .filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts') && f !== 'index.ts')
            .sort();

        for (const file of files) {
            const content = fs.readFileSync(path.join(this.migrationsPath, file), 'utf-8');
            this.parseCreateTable(content, tables);
            this.parseDropTable(content, tables);
        }

        return tables;
    }

    /**
     * Parse createTable calls in migration content
     */
    private parseCreateTable(content: string, tables: Map<string, TableInfo>): void {
        // Match: createTable('tablename', (table) => { ... })
        const createTableRegex = /createTable\s*\(\s*['"`](\w+)['"`]\s*,\s*\((?:table|t)\)\s*=>\s*\{([\s\S]*?)\}\s*\)/g;
        
        let match;
        while ((match = createTableRegex.exec(content)) !== null) {
            const tableName = match[1];
            const tableBody = match[2];
            const columns = this.parseColumns(tableBody);
            
            tables.set(tableName, { name: tableName, columns });
        }
    }

    /**
     * Parse dropTable calls and remove from tables map
     */
    private parseDropTable(content: string, tables: Map<string, TableInfo>): void {
        const dropTableRegex = /dropTable\s*\(\s*['"`](\w+)['"`]\s*\)/g;
        
        let match;
        while ((match = dropTableRegex.exec(content)) !== null) {
            const tableName = match[1];
            // Only remove if this is in the up() method - checking context
            if (content.includes('async up()') && content.indexOf(match[0]) > content.indexOf('async up()')) {
                tables.delete(tableName);
            }
        }
    }

    /**
     * Parse column definitions from table body
     */
    private parseColumns(tableBody: string): ColumnInfo[] {
        const columns: ColumnInfo[] = [];
        
        // Handle table.timestamps() separately
        if (tableBody.includes('timestamps()')) {
            columns.push({
                name: 'created_at',
                type: 'timestamp',
                nullable: false,
                default: 'NOW()',
                unique: false,
                primaryKey: false,
                references: null,
            });
            columns.push({
                name: 'updated_at',
                type: 'timestamp',
                nullable: false,
                default: 'NOW()',
                unique: false,
                primaryKey: false,
                references: null,
            });
        }

        // Parse id() calls
        const idRegex = /(?:table|t)\.id\s*\(\s*(?:['"`](\w+)['"`])?\s*\)/g;
        let match;
        while ((match = idRegex.exec(tableBody)) !== null) {
            const name = match[1] || 'id';
            columns.push({
                name,
                type: 'text',
                nullable: false,
                default: null,
                unique: false,
                primaryKey: true,
                references: null,
            });
        }

        // Parse other column types
        const colRegex = /(?:table|t)\.(string|text|integer|bigInteger|float|double|decimal|boolean|date|timestamp|json|foreignId|enum|array)\s*\(\s*['"`](\w+)['"`](?:,\s*[^)]+)?\s*\)([^;]*?)(?=[;\n]|$|(?:table|t)\.)/gs;
        
        while ((match = colRegex.exec(tableBody)) !== null) {
            const type = match[1];
            const name = match[2];
            const modifiers = match[3] || '';

            columns.push({
                name,
                type: this.mapTypeToDrizzle(type),
                nullable: modifiers.includes('.nullable()') || modifiers.includes('.default(null)'),
                default: this.extractDefault(modifiers),
                unique: modifiers.includes('.unique()'),
                primaryKey: false,
                references: this.extractReferences(modifiers),
            });
        }

        return columns;
    }

    /**
     * Map migration types to Drizzle types
     */
    private mapTypeToDrizzle(type: string): string {
        const typeMap: Record<string, string> = {
            string: 'varchar',
            text: 'text',
            integer: 'integer',
            bigInteger: 'bigint',
            float: 'real',
            double: 'doublePrecision',
            decimal: 'numeric',
            boolean: 'boolean',
            date: 'date',
            timestamp: 'timestamp',
            json: 'jsonb',
            foreignId: 'text',
            enum: 'varchar',
            array: 'text',
        };
        return typeMap[type] || 'text';
    }

    /**
     * Extract default value from modifiers
     */
    private extractDefault(modifiers: string): string | null {
        const defaultMatch = modifiers.match(/\.(?:default|defaultValue)\s*\(\s*(['"`]?)([^)'"]+)\1\s*\)/);
        if (defaultMatch) {
            return defaultMatch[2];
        }
        return null;
    }

    /**
     * Extract references from modifiers
     */
    private extractReferences(modifiers: string): { table: string; column: string } | null {
        const refMatch = modifiers.match(/\.references\s*\(\s*['"`](\w+)['"`](?:\s*,\s*['"`](\w+)['"`])?\s*\)/);
        if (refMatch) {
            return { table: refMatch[1], column: refMatch[2] || 'id' };
        }
        return null;
    }

    /**
     * Generate Drizzle schema code from tables
     */
    private generateSchemaCode(tables: Map<string, TableInfo>): string {
        let code = `/**
 * Database Schema
 * Auto-generated from migrations by Honorel SchemaGenerator
 * DO NOT EDIT MANUALLY - regenerate with: bun hon migrate
 */
import { pgTable, text, varchar, integer, bigint, real, doublePrecision, numeric, boolean, date, timestamp, jsonb, foreignKey, unique, serial } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

`;

        for (const [_tableName, tableInfo] of tables) {
            code += this.generateTableCode(tableInfo);
            code += '\n';
        }

        return code;
    }

    /**
     * Generate code for a single table
     */
    private generateTableCode(table: TableInfo): string {
        const varName = this.toCamelCase(table.name);
        
        let code = `export const ${varName} = pgTable("${table.name}", {\n`;
        
        for (const col of table.columns) {
            code += `\t${this.toCamelCase(col.name)}: `;
            code += this.generateColumnCode(col);
            code += ',\n';
        }
        
        code += '});\n';
        
        return code;
    }

    /**
     * Generate code for a single column
     */
    private generateColumnCode(col: ColumnInfo): string {
        let code = '';
        const snakeName = this.toSnakeCase(col.name);
        const camelName = this.toCamelCase(col.name);
        
        // Determine if we need to specify column name
        const needsName = snakeName !== camelName;
        
        if (col.primaryKey) {
            if (col.type === 'text') {
                code = needsName ? `text("${snakeName}").primaryKey().notNull()` : 'text().primaryKey().notNull()';
            } else {
                code = 'serial().primaryKey()';
            }
        } else {
            switch (col.type) {
                case 'varchar':
                    code = needsName ? `varchar("${snakeName}", { length: 255 })` : 'varchar({ length: 255 })';
                    break;
                case 'text':
                    code = needsName ? `text("${snakeName}")` : 'text()';
                    break;
                case 'integer':
                    code = needsName ? `integer("${snakeName}")` : 'integer()';
                    break;
                case 'bigint':
                    code = needsName ? `bigint("${snakeName}", { mode: 'number' })` : 'bigint({ mode: "number" })';
                    break;
                case 'real':
                    code = needsName ? `real("${snakeName}")` : 'real()';
                    break;
                case 'doublePrecision':
                    code = needsName ? `doublePrecision("${snakeName}")` : 'doublePrecision()';
                    break;
                case 'numeric':
                    code = needsName ? `numeric("${snakeName}")` : 'numeric()';
                    break;
                case 'boolean':
                    code = needsName ? `boolean("${snakeName}")` : 'boolean()';
                    break;
                case 'date':
                    code = needsName ? `date("${snakeName}")` : 'date()';
                    break;
                case 'timestamp':
                    code = needsName ? `timestamp("${snakeName}", { mode: 'string' })` : 'timestamp({ mode: "string" })';
                    break;
                case 'jsonb':
                    code = needsName ? `jsonb("${snakeName}")` : 'jsonb()';
                    break;
                default:
                    code = needsName ? `text("${snakeName}")` : 'text()';
            }
        }
        
        // Add modifiers
        if (!col.primaryKey) {
            if (!col.nullable) {
                code += '.notNull()';
            }
            
            if (col.default !== null) {
                if (col.default === 'NOW()' || col.default.includes('(')) {
                    code += `.defaultNow()`;
                } else if (typeof col.default === 'string' && !isNaN(Number(col.default))) {
                    code += `.default(${col.default})`;
                } else {
                    code += `.default('${col.default}')`;
                }
            }
            
            if (col.unique) {
                code += '.unique()';
            }
        }
        
        return code;
    }

    /**
     * Convert snake_case to camelCase
     */
    private toCamelCase(str: string): string {
        return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    }

    /**
     * Convert camelCase to snake_case
     */
    private toSnakeCase(str: string): string {
        return str.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '');
    }

    /**
     * Regenerate schema.ts from migrations
     */
    async regenerate(): Promise<void> {
        const tables = await this.parseMigrations();
        
        if (tables.size === 0) {
            console.log('  No tables found in migrations');
            return;
        }

        const schemaCode = this.generateSchemaCode(tables);
        
        // Ensure schema directory exists
        if (!fs.existsSync(this.schemaPath)) {
            fs.mkdirSync(this.schemaPath, { recursive: true });
        }
        
        const schemaFile = path.join(this.schemaPath, 'schema.ts');
        fs.writeFileSync(schemaFile, schemaCode);
        
        // Update index.ts to only export schema (no relations)
        const indexContent = `/**
 * Database Schema
 * Auto-generated - DO NOT EDIT MANUALLY
 */
export * from './schema';
`;
        fs.writeFileSync(path.join(this.schemaPath, 'index.ts'), indexContent);
        
        console.log(`  ✅ Generated schema with ${tables.size} tables`);
    }
}
