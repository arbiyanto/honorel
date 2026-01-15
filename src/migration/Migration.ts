/**
 * Base Migration class
 * Similar to Laravel's Migration
 */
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
        const result = await this.db.execute(`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_name = '${this.escapeIdentifier(name)}'
            )
        `);
        return result[0]?.exists ?? false;
    }

    /**
     * Update rows in a table (safe, parameterized)
     */
    protected async update(
        table: string, 
        values: Record<string, string | number | boolean | null>,
        where?: Record<string, string | number | boolean | null>
    ): Promise<void> {
        const setClauses: string[] = [];
        for (const [key, value] of Object.entries(values)) {
            setClauses.push(`"${this.escapeIdentifier(key)}" = ${this.escapeValue(value)}`);
        }

        let sql = `UPDATE "${this.escapeIdentifier(table)}" SET ${setClauses.join(', ')}`;
        
        if (where && Object.keys(where).length > 0) {
            const whereClauses: string[] = [];
            for (const [key, value] of Object.entries(where)) {
                if (value === null) {
                    whereClauses.push(`"${this.escapeIdentifier(key)}" IS NULL`);
                } else {
                    whereClauses.push(`"${this.escapeIdentifier(key)}" = ${this.escapeValue(value)}`);
                }
            }
            sql += ` WHERE ${whereClauses.join(' AND ')}`;
        }

        await this.db.execute(sql);
    }

    /**
     * Set default value for a column where it's currently NULL
     */
    protected async setColumnDefault(
        table: string,
        column: string,
        defaultValue: string | number | boolean | object
    ): Promise<void> {
        const value = typeof defaultValue === 'object' 
            ? `'${JSON.stringify(defaultValue)}'::jsonb`
            : this.escapeValue(defaultValue);
        
        const sql = `UPDATE "${this.escapeIdentifier(table)}" SET "${this.escapeIdentifier(column)}" = ${value} WHERE "${this.escapeIdentifier(column)}" IS NULL`;
        await this.db.execute(sql);
    }

    /**
     * Copy value from one column to another
     */
    protected async copyColumnValue(
        table: string,
        fromColumn: string,
        toColumn: string
    ): Promise<void> {
        const sql = `UPDATE "${this.escapeIdentifier(table)}" SET "${this.escapeIdentifier(toColumn)}" = "${this.escapeIdentifier(fromColumn)}" WHERE "${this.escapeIdentifier(toColumn)}" IS NULL`;
        await this.db.execute(sql);
    }

    /**
     * Escape identifier (table/column names) to prevent SQL injection
     */
    private escapeIdentifier(identifier: string): string {
        // Remove any quotes and special characters that could cause injection
        return identifier.replace(/[^a-zA-Z0-9_]/g, '');
    }

    /**
     * Escape value for SQL to prevent injection
     */
    private escapeValue(value: string | number | boolean | null): string {
        if (value === null) return 'NULL';
        if (typeof value === 'boolean') return value ? 'true' : 'false';
        if (typeof value === 'number') return value.toString();
        // Escape single quotes by doubling them
        return `'${String(value).replace(/'/g, "''")}'`;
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
        // Add DEFAULT NULL so that Drizzle can insert null values
        this.modifiers.push('DEFAULT NULL');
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
