import { eq, and } from 'drizzle-orm';

/**
 * Laravel-like BaseModel for Drizzle ORM
 * Provides Eloquent-style query methods with type casting and relationships
 */
export abstract class BaseModel {
    protected static table: any;
    protected static db: any;
    protected static primaryKey: string = 'id';
    protected static timestamps: boolean = true;
    
    /**
     * Define attribute casting (similar to Laravel's $casts)
     */
    protected static casts: Record<string, string> = {};
    
    /**
     * Default values for attributes
     */
    protected static defaults: Record<string, any> = {};
    
    /**
     * Fields that should be set to null if undefined/empty
     */
    protected static nullable: string[] = [];

    /**
     * Set the database instance for all models
     */
    static setDb(db: any) {
        this.db = db;
    }

    // ============================================
    // RELATIONSHIPS
    // ============================================

    /**
     * Define a one-to-many relationship
     * Example: User.hasMany(Post, 'userId')
     */
    static hasMany<T extends typeof BaseModel>(
        relatedModel: T,
        foreignKey: string
    ) {
        return {
            type: 'hasMany' as const,
            model: relatedModel,
            foreignKey,
            load: async (parentId: string | number) => {
                return await relatedModel.where({ [foreignKey]: parentId });
            },
        };
    }

    /**
     * Define a belongs-to relationship
     * Example: Post.belongsTo(User, 'userId')
     */
    static belongsTo<T extends typeof BaseModel>(
        relatedModel: T,
        foreignKey: string,
        ownerKey: string = 'id'
    ) {
        return {
            type: 'belongsTo' as const,
            model: relatedModel,
            foreignKey,
            ownerKey,
            load: async (foreignValue: string | number) => {
                return await relatedModel.find(foreignValue);
            },
        };
    }

    /**
     * Define a has-one relationship
     * Example: User.hasOne(Profile, 'userId')
     */
    static hasOne<T extends typeof BaseModel>(
        relatedModel: T,
        foreignKey: string
    ) {
        return {
            type: 'hasOne' as const,
            model: relatedModel,
            foreignKey,
            load: async (parentId: string | number) => {
                return await relatedModel.first({ [foreignKey]: parentId });
            },
        };
    }

    /**
     * Load a relationship for a single record
     * Example: await User.with(user, 'posts')
     */
    static async with<T = any>(
        record: T,
        relationName: string
    ): Promise<T & { [key: string]: any }> {
        const relation = (this as any)[relationName];
        if (!relation || typeof relation !== 'object') {
            throw new Error(`Relationship '${relationName}' not defined on model`);
        }

        const primaryValue = (record as any)[this.primaryKey];
        let relatedData;

        if (relation.type === 'belongsTo') {
            const foreignValue = (record as any)[relation.foreignKey];
            relatedData = foreignValue ? await relation.load(foreignValue) : null;
        } else {
            relatedData = await relation.load(primaryValue);
        }

        return { ...record, [relationName]: relatedData };
    }

    /**
     * Load multiple relationships for a single record
     * Example: await User.withMany(user, ['posts', 'profile'])
     */
    static async withMany<T = any>(
        record: T,
        relationNames: string[]
    ): Promise<T & { [key: string]: any }> {
        let result = { ...record } as T & { [key: string]: any };
        
        for (const relationName of relationNames) {
            result = await this.with(result, relationName);
        }
        
        return result;
    }

    /**
     * Get all records with a relationship loaded
     * Example: await User.allWith('posts')
     */
    static async allWith<T = any>(relationName: string): Promise<T[]> {
        const records = await this.all<T>();
        return Promise.all(records.map(record => this.with(record, relationName)));
    }

    /**
     * Find a record with relationships loaded
     * Example: await User.findWith('abc-123', ['posts', 'profile'])
     */
    static async findWith<T = any>(
        id: string | number,
        relationNames: string | string[]
    ): Promise<(T & { [key: string]: any }) | null> {
        const record = await this.find<T>(id);
        if (!record) return null;
        
        const names = Array.isArray(relationNames) ? relationNames : [relationNames];
        return this.withMany(record, names);
    }

    // ============================================
    // TYPE CASTING
    // ============================================

    /**
     * Cast a single value according to the defined casts
     */
    protected static castValue(key: string, value: any): any {
        const castType = this.casts[key];
        if (!castType || value === null || value === undefined) {
            return value;
        }

        switch (castType) {
            case 'integer':
            case 'int':
                return Math.round(Number(value));
            case 'float':
            case 'real':
            case 'double':
                return Number(value);
            case 'string':
                return String(value);
            case 'boolean':
            case 'bool':
                return Boolean(value);
            case 'date':
                return value instanceof Date ? value : new Date(value);
            case 'json':
                return typeof value === 'string' ? JSON.parse(value) : value;
            default:
                return value;
        }
    }

    /**
     * Prepare data for insertion/update, applying casts and defaults
     */
    protected static prepareData(data: Record<string, any>, isCreate: boolean = false): Record<string, any> {
        const prepared: Record<string, any> = {};

        // Apply defaults for create operations
        if (isCreate) {
            for (const [key, defaultValue] of Object.entries(this.defaults)) {
                if (data[key] === undefined) {
                    prepared[key] = typeof defaultValue === 'function' ? defaultValue() : defaultValue;
                }
            }
        }

        // Copy and cast values
        for (const [key, value] of Object.entries(data)) {
            // Handle nullable fields
            if (this.nullable.includes(key) && (value === undefined || value === '')) {
                prepared[key] = null;
            } else {
                const casted = this.castValue(key, value);
                // Convert Date objects to ISO strings for database compatibility
                prepared[key] = casted instanceof Date ? casted.toISOString() : casted;
            }
        }

        // Add timestamps
        if (this.timestamps) {
            const now = new Date().toISOString();
            if (isCreate) {
                prepared.createdAt = prepared.createdAt || now;
            } else {
                prepared.updatedAt = prepared.updatedAt || now;
            }
        }

        return prepared;
    }

    // ============================================
    // CRUD OPERATIONS
    // ============================================

    /**
     * Get all records
     */
    static async all<T = any>(): Promise<T[]> {
        return await this.db.select().from(this.table);
    }

    /**
     * Find a record by primary key
     */
    static async find<T = any>(id: string | number): Promise<T | null> {
        const results = await this.db.select().from(this.table).where(eq(this.table[this.primaryKey], id));
        return results[0] || null;
    }

    /**
     * Find a record by primary key or throw
     */
    static async findOrFail<T = any>(id: string | number): Promise<T> {
        const result = await this.find<T>(id);
        if (!result) {
            throw new Error(`Model not found with ${this.primaryKey}: ${id}`);
        }
        return result;
    }

    /**
     * Get first record matching conditions
     */
    static async first<T = any>(params?: Record<string, any>): Promise<T | null> {
        const results = await this.where<T>(params || {});
        return results[0] || null;
    }

    /**
     * Get first record or throw
     */
    static async firstOrFail<T = any>(params?: Record<string, any>): Promise<T> {
        const result = await this.first<T>(params);
        if (!result) {
            throw new Error('Model not found');
        }
        return result;
    }

    /**
     * Create a new record with automatic casting
     */
    static async create<T = any>(data: Record<string, any>): Promise<T> {
        const preparedData = this.prepareData(data, true);
        const results = await this.db.insert(this.table).values(preparedData).returning();
        return results[0];
    }

    /**
     * Filter records by conditions
     */
    static async where<T = any>(params: Record<string, any>): Promise<T[]> {
        let query = this.db.select().from(this.table);
        const conditions = [];

        for (const [key, value] of Object.entries(params)) {
            if (this.table[key]) {
                conditions.push(eq(this.table[key], value));
            }
        }

        if (conditions.length > 0) {
            query = query.where(and(...conditions));
        }

        return await query;
    }

    /**
     * Update a record by primary key with automatic casting
     */
    static async update<T = any>(id: string | number, data: Record<string, any>): Promise<T> {
        const preparedData = this.prepareData(data, false);
        
        const results = await this.db.update(this.table)
            .set(preparedData)
            .where(eq(this.table[this.primaryKey], id))
            .returning();
        return results[0];
    }

    /**
     * Delete a record by primary key
     */
    static async destroy(id: string | number): Promise<void> {
        await this.db.delete(this.table).where(eq(this.table[this.primaryKey], id));
    }

    /**
     * Delete (alias for destroy)
     */
    static async delete(id: string | number): Promise<void> {
        return this.destroy(id);
    }

    /**
     * Count records
     */
    static async count(params?: Record<string, any>): Promise<number> {
        const results = await this.where(params || {});
        return results.length;
    }

    /**
     * Check if record exists
     */
    static async exists(params: Record<string, any>): Promise<boolean> {
        const result = await this.first(params);
        return result !== null;
    }

    /**
     * Update or create a record
     */
    static async updateOrCreate<T = any>(
        searchParams: Record<string, any>,
        updateData: Record<string, any>
    ): Promise<T> {
        const existing = await this.first<T>(searchParams);
        
        if (existing) {
            return await this.update<T>((existing as any)[this.primaryKey], updateData);
        }
        
        return await this.create<T>({ ...searchParams, ...updateData });
    }

    /**
     * First or create a record
     */
    static async firstOrCreate<T = any>(
        searchParams: Record<string, any>,
        createData?: Record<string, any>
    ): Promise<T> {
        const existing = await this.first<T>(searchParams);
        
        if (existing) {
            return existing;
        }
        
        return await this.create<T>({ ...searchParams, ...(createData || {}) });
    }
}
