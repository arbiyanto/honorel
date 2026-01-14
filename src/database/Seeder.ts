/**
 * Laravel-style Seeder for Honorel
 * 
 * Provides a structured way to seed your database with initial data.
 * Supports both raw table inserts and Eloquent-style Model operations.
 * 
 * Usage:
 * ```typescript
 * class UserSeeder extends Seeder {
 *     async run(): Promise<void> {
 *         // Using Factory
 *         await UserFactory.count(10).create();
 *         
 *         // Using Model
 *         await this.create(User, { name: 'Admin', email: 'admin@example.com' });
 *     }
 * }
 * 
 * class DatabaseSeeder extends Seeder {
 *     async run(): Promise<void> {
 *         await this.call(UserSeeder);
 *         await this.call(PostSeeder);
 *     }
 * }
 * 
 * // Run all seeders
 * await DatabaseSeeder.run();
 * ```
 */

import { BaseModel } from './BaseModel';

export abstract class Seeder {
    protected static db: any;

    /**
     * Set the database instance for all seeders
     */
    static setDb(db: any) {
        this.db = db;
    }

    /**
     * Get the database instance
     */
    protected get db(): any {
        return (this.constructor as typeof Seeder).db;
    }

    /**
     * Run the database seeds
     * Override this method in your seeder classes
     */
    abstract run(): Promise<void>;

    /**
     * Call another seeder
     */
    protected async call<T extends Seeder>(SeederClass: new () => T): Promise<void> {
        const seeder = new SeederClass();
        console.log(`  Running ${SeederClass.name}...`);
        const startTime = Date.now();
        await seeder.run();
        const elapsed = Date.now() - startTime;
        console.log(`  ✓ ${SeederClass.name} completed in ${elapsed}ms`);
    }

    /**
     * Call multiple seeders
     */
    protected async callMany<T extends Seeder>(SeederClasses: Array<new () => T>): Promise<void> {
        for (const SeederClass of SeederClasses) {
            await this.call(SeederClass);
        }
    }

    /**
     * Run this seeder (static entry point)
     */
    static async run(): Promise<void> {
        const seeder = new (this as any)();
        console.log(`\n🌱 Seeding database...\n`);
        const startTime = Date.now();
        await seeder.run();
        const elapsed = Date.now() - startTime;
        console.log(`\n✅ Database seeding completed in ${elapsed}ms\n`);
    }

    /**
     * Run multiple seeders (static entry point)
     */
    static async runMany<T extends Seeder>(SeederClasses: Array<new () => T>): Promise<void> {
        console.log(`\n🌱 Seeding database...\n`);
        const startTime = Date.now();
        
        for (const SeederClass of SeederClasses) {
            const seeder = new SeederClass();
            console.log(`Running ${SeederClass.name}...`);
            const seederStart = Date.now();
            await seeder.run();
            const seederElapsed = Date.now() - seederStart;
            console.log(`✓ ${SeederClass.name} completed in ${seederElapsed}ms`);
        }
        
        const elapsed = Date.now() - startTime;
        console.log(`\n✅ Database seeding completed in ${elapsed}ms\n`);
    }

    // ============================================
    // RAW TABLE OPERATIONS
    // ============================================

    /**
     * Truncate a table before seeding (use with caution!)
     */
    protected async truncate(table: any): Promise<void> {
        if (!this.db) {
            throw new Error('Database not set. Call Seeder.setDb() first.');
        }
        await this.db.delete(table);
    }

    /**
     * Insert raw data into a table
     */
    protected async insert(table: any, data: Record<string, any> | Record<string, any>[]): Promise<any[]> {
        if (!this.db) {
            throw new Error('Database not set. Call Seeder.setDb() first.');
        }
        const values = Array.isArray(data) ? data : [data];
        return await this.db.insert(table).values(values).returning();
    }

    // ============================================
    // ELOQUENT-STYLE MODEL OPERATIONS (CRUD)
    // ============================================

    /**
     * Create a record using a Model (like Laravel's Model::create())
     * @example await this.create(User, { name: 'John', email: 'john@example.com' });
     */
    protected async create<T extends typeof BaseModel>(
        Model: T,
        data: Record<string, any>
    ): Promise<InstanceType<T>> {
        return await Model.create(data);
    }

    /**
     * Create multiple records using a Model
     * @example await this.createMany(User, [{ name: 'A' }, { name: 'B' }]);
     */
    protected async createMany<T extends typeof BaseModel>(
        Model: T,
        dataArray: Record<string, any>[]
    ): Promise<InstanceType<T>[]> {
        const results: InstanceType<T>[] = [];
        for (const data of dataArray) {
            results.push(await Model.create(data));
        }
        return results;
    }

    /**
     * Update a record by ID using a Model (like Laravel's Model::find()->update())
     * @example await this.update(User, 'user-123', { name: 'Updated Name' });
     */
    protected async update<T extends typeof BaseModel>(
        Model: T,
        id: string | number,
        data: Record<string, any>
    ): Promise<InstanceType<T>> {
        return await Model.update(id, data);
    }

    /**
     * Delete a record by ID using a Model (like Laravel's Model::destroy())
     * @example await this.destroy(User, 'user-123');
     */
    protected async destroy<T extends typeof BaseModel>(
        Model: T,
        id: string | number
    ): Promise<void> {
        await Model.destroy(id);
    }

    /**
     * Alias for destroy (Laravel style)
     */
    protected async delete<T extends typeof BaseModel>(
        Model: T,
        id: string | number
    ): Promise<void> {
        return this.destroy(Model, id);
    }

    /**
     * Get all records from a Model (like Laravel's Model::all())
     * @example const users = await this.all(User);
     */
    protected async all<T extends typeof BaseModel>(Model: T): Promise<InstanceType<T>[]> {
        return await Model.all();
    }

    /**
     * Find a record by ID using a Model (like Laravel's Model::find())
     * @example const user = await this.find(User, 'user-123');
     */
    protected async find<T extends typeof BaseModel>(
        Model: T,
        id: string | number
    ): Promise<InstanceType<T> | null> {
        return await Model.find(id);
    }

    /**
     * Get first record matching conditions (like Laravel's Model::where()->first())
     * @example const admin = await this.first(User, { role: 'admin' });
     */
    protected async first<T extends typeof BaseModel>(
        Model: T,
        conditions?: Record<string, any>
    ): Promise<InstanceType<T> | null> {
        return await Model.first(conditions);
    }

    /**
     * Get records matching conditions (like Laravel's Model::where()->get())
     * @example const admins = await this.where(User, { role: 'admin' });
     */
    protected async where<T extends typeof BaseModel>(
        Model: T,
        conditions: Record<string, any>
    ): Promise<InstanceType<T>[]> {
        return await Model.where(conditions);
    }

    /**
     * First or create a record (like Laravel's Model::firstOrCreate())
     * @example await this.firstOrCreate(User, { email: 'admin@x.com' }, { name: 'Admin' });
     */
    protected async firstOrCreate<T extends typeof BaseModel>(
        Model: T,
        searchParams: Record<string, any>,
        createData?: Record<string, any>
    ): Promise<InstanceType<T>> {
        return await Model.firstOrCreate(searchParams, createData);
    }

    /**
     * Update or create a record (like Laravel's Model::updateOrCreate())
     * @example await this.updateOrCreate(User, { email: 'admin@x.com' }, { name: 'Updated' });
     */
    protected async updateOrCreate<T extends typeof BaseModel>(
        Model: T,
        searchParams: Record<string, any>,
        updateData: Record<string, any>
    ): Promise<InstanceType<T>> {
        return await Model.updateOrCreate(searchParams, updateData);
    }

    /**
     * Count records (like Laravel's Model::count())
     * @example const count = await this.count(User);
     */
    protected async count<T extends typeof BaseModel>(
        Model: T,
        conditions?: Record<string, any>
    ): Promise<number> {
        return await Model.count(conditions);
    }

    /**
     * Check if record exists (like Laravel's Model::exists())
     * @example if (await this.exists(User, { email: 'admin@x.com' })) { ... }
     */
    protected async exists<T extends typeof BaseModel>(
        Model: T,
        conditions: Record<string, any>
    ): Promise<boolean> {
        return await Model.exists(conditions);
    }

    // ============================================
    // RELATIONSHIP LOADING
    // ============================================

    /**
     * Load a relationship on a record (like Laravel's $model->load('relation'))
     * @example const userWithPosts = await this.with(User, user, 'posts');
     */
    protected async with<T extends typeof BaseModel>(
        Model: T,
        record: any,
        relationName: string
    ): Promise<any> {
        return await Model.with(record, relationName);
    }

    /**
     * Load multiple relationships on a record
     * @example const user = await this.withMany(User, user, ['posts', 'profile']);
     */
    protected async withMany<T extends typeof BaseModel>(
        Model: T,
        record: any,
        relationNames: string[]
    ): Promise<any> {
        return await Model.withMany(record, relationNames);
    }

    /**
     * Get all records with a relationship loaded
     * @example const usersWithPosts = await this.allWith(User, 'posts');
     */
    protected async allWith<T extends typeof BaseModel>(
        Model: T,
        relationName: string
    ): Promise<any[]> {
        return await Model.allWith(relationName);
    }

    // ============================================
    // UTILITY METHODS
    // ============================================

    /**
     * Log a message during seeding
     */
    protected log(message: string): void {
        console.log(`    → ${message}`);
    }

    /**
     * Generate a UUID
     */
    protected uuid(): string {
        return crypto.randomUUID();
    }

    /**
     * Sleep for a given number of milliseconds
     */
    protected async sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
