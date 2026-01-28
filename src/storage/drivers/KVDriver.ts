/**
 * Cloudflare KV Storage Driver
 * Uses Cloudflare KV REST API for key-value storage
 * 
 * This driver is designed for storing small files, config, or metadata.
 * For large files, use S3Driver or R2Driver instead.
 * 
 * KV API Limits:
 * - Max key size: 512 bytes
 * - Max value size: 25 MiB (but recommended < 100 KB for performance)
 * - Max metadata size: 1024 bytes
 */

import type { StorageDriver, PutOptions, ListResult } from './LocalDriver';

/** Maximum value size for KV (25 MiB) */
const MAX_VALUE_SIZE = 25 * 1024 * 1024;
/** Recommended max size for performance (100 KB) */
const RECOMMENDED_MAX_SIZE = 100 * 1024;

export interface KVDriverConfig {
    accountId: string;
    namespaceId: string;
    apiToken: string;
    /** Optional base URL for the KV API (useful for testing) */
    baseUrl?: string;
}

export interface KVMetadata {
    contentType?: string;
    visibility?: 'public' | 'private';
    uploadedAt?: string;
}

export interface KVListResult {
    keys: Array<{
        name: string;
        expiration?: number;
        metadata?: KVMetadata;
    }>;
    list_complete: boolean;
    cursor?: string;
}

export class KVDriver implements StorageDriver {
    private accountId: string;
    private namespaceId: string;
    private apiToken: string;
    private baseUrl: string;

    constructor(config: KVDriverConfig) {
        this.accountId = config.accountId;
        this.namespaceId = config.namespaceId;
        this.apiToken = config.apiToken;
        this.baseUrl = config.baseUrl || 'https://api.cloudflare.com/client/v4';
    }

    private get apiUrl(): string {
        return `${this.baseUrl}/accounts/${this.accountId}/storage/kv/namespaces/${this.namespaceId}`;
    }

    private get headers(): Record<string, string> {
        return {
            'Authorization': `Bearer ${this.apiToken}`,
            'Content-Type': 'application/json',
        };
    }

    /**
     * Store a value in KV
     */
    async put(path: string, content: Buffer | string, options?: PutOptions): Promise<string> {
        const key = this.normalizeKey(path);
        const body = typeof content === 'string' ? content : content.toString('base64');
        const size = typeof content === 'string' ? Buffer.byteLength(content) : content.length;
        
        // Size validation
        if (size > MAX_VALUE_SIZE) {
            throw new Error(`KV put failed: Content size (${size} bytes) exceeds maximum allowed (${MAX_VALUE_SIZE} bytes). Use S3/R2 for large files.`);
        }
        if (size > RECOMMENDED_MAX_SIZE) {
            console.warn(`[KV] Warning: Content size (${size} bytes) exceeds recommended max (${RECOMMENDED_MAX_SIZE} bytes). Consider using S3/R2 for better performance.`);
        }
        
        const metadata: KVMetadata = {
            contentType: options?.contentType || 'application/octet-stream',
            visibility: options?.visibility || 'private',
            uploadedAt: new Date().toISOString(),
        };

        // Use bulk write for metadata support
        const response = await fetch(`${this.apiUrl}/bulk`, {
            method: 'PUT',
            headers: this.headers,
            body: JSON.stringify([{
                key,
                value: body,
                base64: typeof content !== 'string',
                metadata,
            }]),
        });

        if (!response.ok) {
            const error: any = await response.json().catch(() => ({ errors: [{ message: response.statusText }] }));
            throw new Error(`KV put failed: ${error.errors?.[0]?.message || response.statusText}`);
        }

        return path;
    }

    /**
     * Get a value from KV
     */
    async get(path: string): Promise<Buffer | null> {
        const key = this.normalizeKey(path);

        const response = await fetch(`${this.apiUrl}/values/${encodeURIComponent(key)}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${this.apiToken}`,
            },
        });

        if (response.status === 404) {
            return null;
        }

        if (!response.ok) {
            throw new Error(`KV get failed: ${response.statusText}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        return Buffer.from(arrayBuffer);
    }

    /**
     * Delete a value from KV
     */
    async delete(path: string): Promise<boolean> {
        const key = this.normalizeKey(path);

        const response = await fetch(`${this.apiUrl}/values/${encodeURIComponent(key)}`, {
            method: 'DELETE',
            headers: this.headers,
        });

        return response.ok;
    }

    /**
     * Check if a key exists in KV
     */
    async exists(path: string): Promise<boolean> {
        const key = this.normalizeKey(path);

        // Use metadata endpoint which is cheaper than fetching the value
        const response = await fetch(`${this.apiUrl}/metadata/${encodeURIComponent(key)}`, {
            method: 'GET',
            headers: this.headers,
        });

        return response.ok;
    }

    /**
     * Get URL for a key (KV doesn't have public URLs, returns a placeholder)
     */
    async url(path: string): Promise<string> {
        // KV doesn't have public URLs like S3
        // Return a placeholder that could be used with a custom endpoint
        return `kv://${this.namespaceId}/${this.normalizeKey(path)}`;
    }

    /**
     * Copy a value (read + write)
     */
    async copy(from: string, to: string): Promise<boolean> {
        const content = await this.get(from);
        if (!content) return false;
        await this.put(to, content);
        return true;
    }

    /**
     * Move a value (copy + delete)
     */
    async move(from: string, to: string): Promise<boolean> {
        const copied = await this.copy(from, to);
        if (!copied) return false;
        return this.delete(from);
    }

    /**
     * List keys with optional prefix
     */
    async list(prefix?: string, cursor?: string): Promise<ListResult> {
        const params = new URLSearchParams();
        if (prefix) params.set('prefix', prefix);
        if (cursor) params.set('cursor', cursor);

        const response = await fetch(`${this.apiUrl}/keys?${params.toString()}`, {
            method: 'GET',
            headers: this.headers,
        });

        if (!response.ok) {
            throw new Error(`KV list failed: ${response.statusText}`);
        }

        const data = await response.json() as { result: KVListResult['keys']; result_info: { cursor?: string } };
        
        return {
            files: (data.result || []).map(k => ({ path: k.name })),
            hasMore: !!data.result_info?.cursor,
            cursor: data.result_info?.cursor,
        };
    }

    /**
     * Normalize key path (remove leading slashes)
     */
    private normalizeKey(path: string): string {
        return path.replace(/^\/+/, '');
    }
}

/**
 * Create KV driver from environment variables
 */
export function createKVDriver(): KVDriver {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const namespaceId = process.env.CLOUDFLARE_KV_NAMESPACE_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !namespaceId || !apiToken) {
        throw new Error('CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_KV_NAMESPACE_ID, and CLOUDFLARE_API_TOKEN must be set');
    }

    return new KVDriver({
        accountId,
        namespaceId,
        apiToken,
    });
}
