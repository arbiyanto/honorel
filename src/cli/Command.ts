/**
 * Base Command class for CLI commands
 * Similar to Laravel's Artisan Command
 */
export abstract class Command {
    /**
     * Command signature (e.g., "make:model {name}")
     */
    abstract signature: string;

    /**
     * Command description
     */
    abstract description: string;

    /**
     * Execute the command
     */
    abstract handle(args: string[], options: Record<string, string | boolean>): Promise<void>;

    /**
     * Get command name from signature
     */
    get name(): string {
        return this.signature.split(' ')[0];
    }

    /**
     * Print info message
     */
    protected info(message: string): void {
        console.log(`\x1b[32m${message}\x1b[0m`);
    }

    /**
     * Print error message
     */
    protected error(message: string): void {
        console.log(`\x1b[31m${message}\x1b[0m`);
    }

    /**
     * Print warning message
     */
    protected warn(message: string): void {
        console.log(`\x1b[33m${message}\x1b[0m`);
    }

    /**
     * Print a line
     */
    protected line(message: string = ''): void {
        console.log(message);
    }

    /**
     * Print a table
     */
    protected table(headers: string[], rows: string[][]): void {
        // Calculate column widths
        const widths = headers.map((h, i) => 
            Math.max(h.length, ...rows.map(r => (r[i] || '').length))
        );

        // Print header
        const headerLine = headers.map((h, i) => h.padEnd(widths[i])).join(' | ');
        console.log(headerLine);
        console.log('-'.repeat(headerLine.length));

        // Print rows
        for (const row of rows) {
            console.log(row.map((c, i) => (c || '').padEnd(widths[i])).join(' | '));
        }
    }

    /**
     * Get current timestamp for migration names
     */
    protected timestamp(): string {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const h = String(now.getHours()).padStart(2, '0');
        const i = String(now.getMinutes()).padStart(2, '0');
        const s = String(now.getSeconds()).padStart(2, '0');
        return `${y}_${m}_${d}_${h}${i}${s}`;
    }

    /**
     * Convert string to PascalCase
     */
    protected toPascalCase(str: string): string {
        return str
            .replace(/_/g, ' ')
            .replace(/\w+/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase())
            .replace(/\s/g, '');
    }

    /**
     * Convert string to snake_case
     */
    protected toSnakeCase(str: string): string {
        return str
            .replace(/([A-Z])/g, '_$1')
            .toLowerCase()
            .replace(/^_/, '');
    }

    /**
     * Convert string to kebab-case
     */
    protected toKebabCase(str: string): string {
        return str
            .replace(/([A-Z])/g, '-$1')
            .toLowerCase()
            .replace(/^-/, '');
    }
}
