/**
 * S3 Storage Driver
 * Compatible with AWS S3 and S3-compatible services (Cloudflare R2, MinIO, etc.)
 */

import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
    HeadObjectCommand,
    CopyObjectCommand,
    ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { StorageDriver, PutOptions, ListResult } from './LocalDriver';

export interface S3DriverConfig {
    bucket: string;
    region?: string;
    endpoint?: string;
    accessKeyId: string;
    secretAccessKey: string;
    publicUrl?: string; // For generating public URLs
    forcePathStyle?: boolean; // For S3-compatible services
}

export class S3Driver implements StorageDriver {
    private client: S3Client;
    private bucket: string;
    private publicUrl?: string;

    constructor(config: S3DriverConfig) {
        this.bucket = config.bucket;
        this.publicUrl = config.publicUrl;

        this.client = new S3Client({
            region: config.region || 'auto',
            endpoint: config.endpoint,
            credentials: {
                accessKeyId: config.accessKeyId,
                secretAccessKey: config.secretAccessKey,
            },
            forcePathStyle: config.forcePathStyle,
        });
    }

    async put(path: string, content: Buffer | string, options?: PutOptions): Promise<string> {
        const body = typeof content === 'string' ? Buffer.from(content) : content;

        await this.client.send(new PutObjectCommand({
            Bucket: this.bucket,
            Key: path,
            Body: body,
            ContentType: options?.contentType,
            ACL: options?.visibility === 'public' ? 'public-read' : undefined,
        }));

        return path;
    }

    async get(path: string): Promise<Buffer | null> {
        try {
            const response = await this.client.send(new GetObjectCommand({
                Bucket: this.bucket,
                Key: path,
            }));

            if (!response.Body) {
                return null;
            }

            // Convert stream to buffer
            const chunks: Uint8Array[] = [];
            for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
                chunks.push(chunk);
            }

            return Buffer.concat(chunks);
        } catch (error: any) {
            if (error.name === 'NoSuchKey' || error.$metadata?.httpStatusCode === 404) {
                return null;
            }
            throw error;
        }
    }

    async delete(path: string): Promise<boolean> {
        try {
            await this.client.send(new DeleteObjectCommand({
                Bucket: this.bucket,
                Key: path,
            }));
            return true;
        } catch {
            return false;
        }
    }

    async exists(path: string): Promise<boolean> {
        try {
            await this.client.send(new HeadObjectCommand({
                Bucket: this.bucket,
                Key: path,
            }));
            return true;
        } catch {
            return false;
        }
    }

    async url(path: string): Promise<string> {
        if (this.publicUrl) {
            return `${this.publicUrl}/${path}`;
        }
        // Default S3 URL format
        return `https://${this.bucket}.s3.amazonaws.com/${path}`;
    }

    async copy(from: string, to: string): Promise<boolean> {
        try {
            await this.client.send(new CopyObjectCommand({
                Bucket: this.bucket,
                CopySource: `${this.bucket}/${from}`,
                Key: to,
            }));
            return true;
        } catch {
            return false;
        }
    }

    async move(from: string, to: string): Promise<boolean> {
        const copied = await this.copy(from, to);
        if (!copied) return false;
        return this.delete(from);
    }

    async list(prefix?: string): Promise<ListResult> {
        try {
            const response = await this.client.send(new ListObjectsV2Command({
                Bucket: this.bucket,
                Prefix: prefix,
                MaxKeys: 1000,
            }));

            const files = (response.Contents || []).map(obj => ({
                path: obj.Key || '',
                size: obj.Size,
                lastModified: obj.LastModified,
            }));

            return {
                files,
                hasMore: response.IsTruncated || false,
                cursor: response.NextContinuationToken,
            };
        } catch {
            return { files: [], hasMore: false };
        }
    }

    async temporaryUrl(path: string, expiresInSeconds: number = 3600): Promise<string> {
        const command = new GetObjectCommand({
            Bucket: this.bucket,
            Key: path,
        });

        return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
    }
}

/**
 * Create S3 driver from environment variables
 */
export function createS3Driver(): S3Driver {
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    const bucket = process.env.AWS_S3_BUCKET;
    const region = process.env.AWS_REGION || 'us-east-1';
    const publicUrl = process.env.AWS_S3_PUBLIC_URL;

    if (!accessKeyId || !secretAccessKey || !bucket) {
        throw new Error('AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_S3_BUCKET must be set');
    }

    return new S3Driver({
        bucket,
        region,
        accessKeyId,
        secretAccessKey,
        publicUrl,
    });
}

/**
 * Create Cloudflare R2 driver from environment variables
 */
export function createR2Driver(): S3Driver {
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    const bucket = process.env.R2_BUCKET;
    const accountId = process.env.R2_ACCOUNT_ID;
    const publicUrl = process.env.R2_PUBLIC_URL;

    if (!accessKeyId || !secretAccessKey || !bucket || !accountId) {
        throw new Error('R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, and R2_ACCOUNT_ID must be set');
    }

    return new S3Driver({
        bucket,
        accessKeyId,
        secretAccessKey,
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        publicUrl,
        forcePathStyle: true,
    });
}
