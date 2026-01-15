/**
 * Base Migration class
 * Similar to Laravel's Migration
 */
import { sql } from 'drizzle-orm';

export abstract class Migration {
    protected db: any;

    constructor(db: any) {
        this.db = db;
    }

    /**
     * Run the migrations
     */
    abstract up(): Promise<void>;

    /**
     * Reverse the migrations
     */
    abstract down(): Promise<void>;

    /**
     * Execute raw SQL
     */
    protected async raw(sql: string): Promise<void> {
        await this.db.execute(sql);
    }

    /**
     * Create a new table
     */
    protected async createTable(name: string, callback: (table: TableBuilder) => void): Promise<void> {
        const builder = new TableBuilder(name);
        callback(builder);
        const sql = builder.toCreateSQL();
        await this.raw(sql);
    }

    /**
     * Drop a table
     */
    protected async dropTable(name: string): Promise<void> {
        await this.raw(`DROP TABLE IF EXISTS "${name}" CASCADE`);
    }

    /**
     * Drop a table if it exists
     */
    protected async dropTableIfExists(name: string): Promise<void> {
        await this.dropTable(name);
    }

    /**
     * Modify an existing table
     */
    protected async table(name: string, callback: (table: TableModifier) => void): Promise<void> {
        const modifier = new TableModifier(name);
        callback(modifier);
        const statements = modifier.toAlterSQL();
        for (const sql of statements) {
            await this.raw(sql);
        }
    }

    /**
     * Rename a table
     */
    protected async renameTable(from: string, to: string): Promise<void> {
        await this.raw(`ALTER TABLE "${from}" RENAME TO "${to}"`);
    }

    /**
     * Check if table exists
     */
    protected async hasTable(name: string): Promise<boolean> {
        const result = await this.db.execute(sql`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_name = ${name}
            )
        `);
        return result[0]?.exists ?? false;
    }
}

/**
 * Table Builder for creating new tables
 */
export class TableBuilder {
    private name: string;
    private columns: ColumnDefinition[] = [];
    private indexes: string[] = [];

    constructor(name: string) {
        this.name = name;
    }

    /**
     * Add auto-incrementing ID
     */
    id(name: string = 'id'): ColumnDefinition {
        return this.addColumn(name, 'TEXT PRIMARY KEY');
    }

    /**
     * Add UUID primary key
     */
    uuid(name: string = 'id'): ColumnDefinition {
        return this.addColumn(name, 'UUID PRIMARY KEY DEFAULT gen_random_uuid()');
    }

    /**
     * Add string/varchar column
     */
    string(name: string, length: number = 255): ColumnDefinition {
        return this.addColumn(name, `VARCHAR(${length})`);
    }

    /**
     * Add text column
     */
    text(name: string): ColumnDefinition {
        return this.addColumn(name, 'TEXT');
    }

    /**
     * Add integer column
     */
    integer(name: string): ColumnDefinition {
        return this.addColumn(name, 'INTEGER');
    }

    /**
     * Add big integer column
     */
    bigInteger(name: string): ColumnDefinition {
        return this.addColumn(name, 'BIGINT');
    }

    /**
     * Add float/real column
     */
    float(name: string): ColumnDefinition {
        return this.addColumn(name, 'REAL');
    }

    /**
     * Add double column
     */
    double(name: string): ColumnDefinition {
        return this.addColumn(name, 'DOUBLE PRECISION');
    }

    /**
     * Add decimal column
     */
    decimal(name: string, precision: number = 8, scale: number = 2): ColumnDefinition {
        return this.addColumn(name, `DECIMAL(${precision}, ${scale})`);
    }

    /**
     * Add boolean column
     */
    boolean(name: string): ColumnDefinition {
        return this.addColumn(name, 'BOOLEAN');
    }

    /**
     * Add date column
     */
    date(name: string): ColumnDefinition {
        return this.addColumn(name, 'DATE');
    }

    /**
     * Add timestamp column
     */
    timestamp(name: string): ColumnDefinition {
        return this.addColumn(name, 'TIMESTAMP');
    }

    /**
     * Add created_at and updated_at timestamps
     */
    timestamps(): void {
        this.addColumn('created_at', 'TIMESTAMP').defaultValue('NOW()');
        this.addColumn('updated_at', 'TIMESTAMP').defaultValue('NOW()');
    }

    /**
     * Add JSON/JSONB column
     */
    json(name: string): ColumnDefinition {
        return this.addColumn(name, 'JSONB');
    }

    /**
     * Add foreign key column
     */
    foreignId(name: string): ColumnDefinition {
        return this.addColumn(name, 'TEXT');
    }

    /**
     * Add enum column (stores as VARCHAR, enum type created separately)
     */
    enum(name: string, _values: string[]): ColumnDefinition {
        // For PostgreSQL, we store as VARCHAR since enum types need to be created separately
        // The values array is kept for documentation/validation purposes
        return this.addColumn(name, `VARCHAR(100)`);
    }

    /**
     * Add array column (TEXT[])
     */
    array(name: string): ColumnDefinition {
        return this.addColumn(name, 'TEXT[]');
    }

    private addColumn(name: string, type: string): ColumnDefinition {
        const col = new ColumnDefinition(name, type);
        this.columns.push(col);
        return col;
    }

    /**
     * Add an index
     */
    index(columns: string | string[], name?: string): void {
        const cols = Array.isArray(columns) ? columns : [columns];
        const indexName = name || `${this.name}_${cols.join('_')}_idx`;
        this.indexes.push(`CREATE INDEX "${indexName}" ON "${this.name}" (${cols.map(c => `"${c}"`).join(', ')})`);
    }

    /**
     * Generate CREATE TABLE SQL
     */
    toCreateSQL(): string {
        const columnDefs = this.columns.map(c => c.toSQL()).join(',\n    ');
        return `CREATE TABLE IF NOT EXISTS "${this.name}" (\n    ${columnDefs}\n)`;
    }

    /**
     * Get index creation statements
     */
    getIndexSQL(): string[] {
        return this.indexes;
    }
}

/**
 * Column Definition
 */
class ColumnDefinition {
    private name: string;
    private type: string;
    private modifiers: string[] = [];

    constructor(name: string, type: string) {
        this.name = name;
        this.type = type;
    }

    nullable(): ColumnDefinition {
        // Makes the column nullable by removing NOT NULL constraint
        // In SQL, columns are nullable by default unless NOT NULL is specified
        return this;
    }

    notNullable(): ColumnDefinition {
        this.modifiers.push('NOT NULL');
        return this;
    }

    unique(): ColumnDefinition {
        this.modifiers.push('UNIQUE');
        return this;
    }

    defaultValue(value: string | number | boolean | null): ColumnDefinition {
        if (value === null) {
            this.modifiers.push('DEFAULT NULL');
        } else if (typeof value === 'string' && !value.includes('(')) {
            this.modifiers.push(`DEFAULT '${value}'`);
        } else {
            this.modifiers.push(`DEFAULT ${value}`);
        }
        return this;
    }

    /**
     * Alias for defaultValue() - Laravel-style syntax
     */
    default(value: string | number | boolean | null): ColumnDefinition {
        return this.defaultValue(value);
    }

    references(table: string, column: string = 'id'): ColumnDefinition {
        this.modifiers.push(`REFERENCES "${table}"("${column}")`);
        return this;
    }

    toSQL(): string {
        const parts = [`"${this.name}"`, this.type, ...this.modifiers];
        return parts.join(' ');
    }
}

/**
 * Table Modifier for altering existing tables
 */
class TableModifier {
    private name: string;
    private operations: string[] = [];

    constructor(name: string) {
        this.name = name;
    }

    /**
     * Add a column
     */
    addColumn(name: string, type: string): void {
        this.operations.push(`ALTER TABLE "${this.name}" ADD COLUMN "${name}" ${type}`);
    }

    /**
     * Drop a column
     */
    dropColumn(name: string): void {
        this.operations.push(`ALTER TABLE "${this.name}" DROP COLUMN IF EXISTS "${name}"`);
    }

    /**
     * Rename a column
     */
    renameColumn(from: string, to: string): void {
        this.operations.push(`ALTER TABLE "${this.name}" RENAME COLUMN "${from}" TO "${to}"`);
    }

    /**
     * Add string column
     */
    string(name: string, length: number = 255): void {
        this.addColumn(name, `VARCHAR(${length})`);
    }

    /**
     * Add text column
     */
    text(name: string): void {
        this.addColumn(name, 'TEXT');
    }

    /**
     * Add integer column
     */
    integer(name: string): void {
        this.addColumn(name, 'INTEGER');
    }

    /**
     * Add boolean column
     */
    boolean(name: string): void {
        this.addColumn(name, 'BOOLEAN');
    }

    /**
     * Add timestamp column
     */
    timestamp(name: string): void {
        this.addColumn(name, 'TIMESTAMP');
    }

    /**
     * Add JSON column
     */
    json(name: string): void {
        this.addColumn(name, 'JSONB');
    }

    /**
     * Generate ALTER statements
     */
    toAlterSQL(): string[] {
        return this.operations;
    }
}

// For backwards compatibility / type hints
export const Schema = TableBuilder;
