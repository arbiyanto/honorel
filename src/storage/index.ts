/**
 * Storage Manager
 * Facade for file storage operations with driver abstraction
 */

import { type StorageDriver, type PutOptions, type ListResult, LocalDriver } from './drivers/LocalDriver';
import { S3Driver, createS3Driver, createR2Driver } from './drivers/S3Driver';
import { KVDriver, createKVDriver } from './drivers/KVDriver';

export type { StorageDriver, PutOptions, ListResult };

// Registered disks
const disks = new Map<string, StorageDriver>();

// Default disk name
let defaultDisk = 'local';

/**
 * Register a storage disk
 */
export function registerDisk(name: string, driver: StorageDriver): void {
    disks.set(name, driver);
}

/**
 * Set the default disk
 */
export function setDefaultDisk(name: string): void {
    defaultDisk = name;
}

/**
 * Configure storage from environment
 */
export function configureStorageFromEnv(): void {
    const driver = process.env.STORAGE_DRIVER || 'local';

    // Always register local disk
    disks.set('local', new LocalDriver('./storage', '/storage'));

    if (driver === 's3') {
        try {
            disks.set('s3', createS3Driver());
            defaultDisk = 's3';
            console.log('[STORAGE] Using S3 driver');
        } catch (error) {
            console.warn('[STORAGE] Failed to create S3 driver:', error);
        }
    } else if (driver === 'r2') {
        try {
            disks.set('r2', createR2Driver());
            defaultDisk = 'r2';
            console.log('[STORAGE] Using Cloudflare R2 driver');
        } catch (error) {
            console.warn('[STORAGE] Failed to create R2 driver:', error);
        }
    } else if (driver === 'kv') {
        try {
            disks.set('kv', createKVDriver());
            defaultDisk = 'kv';
            console.log('[STORAGE] Using Cloudflare KV driver');
        } catch (error) {
            console.warn('[STORAGE] Failed to create KV driver:', error);
        }
    }
}

/**
 * Get a disk by name
 */
export function disk(name?: string): StorageDriver {
    const diskName = name || defaultDisk;
    let driver = disks.get(diskName);

    if (!driver) {
        // Auto-register local disk if not registered
        if (diskName === 'local') {
            driver = new LocalDriver('./storage', '/storage');
            disks.set('local', driver);
        } else {
            throw new Error(`Storage disk "${diskName}" not registered`);
        }
    }

    return driver;
}

/**
 * Storage facade - uses default disk
 */
export const storage = {
    async put(path: string, content: Buffer | string, options?: PutOptions): Promise<string> {
        return disk().put(path, content, options);
    },

    async get(path: string): Promise<Buffer | null> {
        return disk().get(path);
    },

    async delete(path: string): Promise<boolean> {
        return disk().delete(path);
    },

    async exists(path: string): Promise<boolean> {
        return disk().exists(path);
    },

    async url(path: string): Promise<string> {
        return disk().url(path);
    },

    async copy(from: string, to: string): Promise<boolean> {
        return disk().copy(from, to);
    },

    async move(from: string, to: string): Promise<boolean> {
        return disk().move(from, to);
    },

    /**
     * Put file and get URL
     */
    async putAndGetUrl(path: string, content: Buffer | string, options?: PutOptions): Promise<string> {
        await disk().put(path, content, options);
        return disk().url(path);
    },
};

export { LocalDriver, S3Driver, createS3Driver, createR2Driver, KVDriver, createKVDriver };
