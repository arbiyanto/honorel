/**
 * Laravel-style Factory for Honorel
 * 
 * Provides a fluent API for defining and creating model instances
 * for testing and seeding purposes.
 * 
 * Usage:
 * ```typescript
 * class UserFactory extends Factory {
 *     definition() {
 *         return {
 *             name: 'John Doe',
 *             email: `user-${this.sequence}@example.com`,
 *         };
 *     }
 * }
 * 
 * // Create instances
 * const user = await UserFactory.create();
 * const users = await UserFactory.count(5).create();
 * ```
 */

export abstract class Factory {
    protected static db: any;
    protected static table: any;
    protected static sequence: number = 0;
    
    private instanceSequence: number;
    private stateModifiers: Array<(attrs: Record<string, any>) => Record<string, any>> = [];
    private instanceCount: number = 1;

    constructor() {
        Factory.sequence++;
        this.instanceSequence = Factory.sequence;
    }

    /**
     * Set the database instance for all factories
     */
    static setDb(db: any) {
        this.db = db;
    }

    /**
     * Set the table for this factory
     */
    static setTable(table: any) {
        this.table = table;
    }

    /**
     * Get the current sequence number
     */
    protected get sequence(): number {
        return this.instanceSequence;
    }

    /**
     * Define the default attributes for the factory
     * Override this method in your factory classes
     */
    abstract definition(): Record<string, any>;

    /**
     * Create a new factory instance
     */
    static new<T extends Factory>(this: new () => T): T {
        return new this();
    }

    /**
     * Set the number of instances to create
     */
    count(count: number): this {
        this.instanceCount = count;
        return this;
    }

    /**
     * Apply a state transformation to the factory
     */
    state(modifier: (attrs: Record<string, any>) => Record<string, any>): this {
        this.stateModifiers.push(modifier);
        return this;
    }

    /**
     * Create model attributes without persisting
     */
    make(overrides: Record<string, any> = {}): Record<string, any>[] {
        const results: Record<string, any>[] = [];
        
        for (let i = 0; i < this.instanceCount; i++) {
            // Reset sequence for each instance in count
            Factory.sequence++;
            this.instanceSequence = Factory.sequence;
            
            let attrs = this.definition();
            
            // Apply state modifiers
            for (const modifier of this.stateModifiers) {
                attrs = { ...attrs, ...modifier(attrs) };
            }
            
            // Apply overrides
            attrs = { ...attrs, ...overrides };
            
            results.push(attrs);
        }
        
        return results;
    }

    /**
     * Create single model attributes without persisting
     */
    makeOne(overrides: Record<string, any> = {}): Record<string, any> {
        return this.make(overrides)[0];
    }

    /**
     * Create and persist model(s) to the database
     */
    async create(overrides: Record<string, any> = {}): Promise<any[]> {
        const data = this.make(overrides);
        const factoryClass = this.constructor as typeof Factory;
        
        if (!factoryClass.db || !factoryClass.table) {
            throw new Error('Factory.db and Factory.table must be set before creating records');
        }
        
        const results = await factoryClass.db
            .insert(factoryClass.table)
            .values(data)
            .returning();
        
        return results;
    }

    /**
     * Create and persist a single model to the database
     */
    async createOne(overrides: Record<string, any> = {}): Promise<any> {
        const results = await this.create(overrides);
        return results[0];
    }

    /**
     * Reset the sequence counter
     */
    static resetSequence(): void {
        this.sequence = 0;
    }

    /**
     * Generate a UUID
     */
    protected uuid(): string {
        return crypto.randomUUID();
    }

    /**
     * Generate a random number between min and max
     */
    protected randomNumber(min: number, max: number): number {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    /**
     * Pick a random element from an array
     */
    protected randomElement<T>(array: T[]): T {
        return array[Math.floor(Math.random() * array.length)];
    }

    /**
     * Generate a random boolean
     */
    protected randomBoolean(): boolean {
        return Math.random() > 0.5;
    }
}
