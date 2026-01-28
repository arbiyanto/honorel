/**
 * Storage Driver Interface
 */
export interface StorageDriver {
    put(path: string, content: Buffer | string, options?: PutOptions): Promise<string>;
    get(path: string): Promise<Buffer | null>;
    delete(path: string): Promise<boolean>;
    exists(path: string): Promise<boolean>;
    url(path: string): Promise<string>;
    copy(from: string, to: string): Promise<boolean>;
    move(from: string, to: string): Promise<boolean>;
    list(prefix?: string): Promise<ListResult>;
    /** Generate a temporary signed URL (S3/R2 only) */
    temporaryUrl?(path: string, expiresInSeconds: number): Promise<string>;
}

export interface PutOptions {
    contentType?: string;
    visibility?: 'public' | 'private';
}

export interface ListResult {
    files: Array<{
        path: string;
        size?: number;
        lastModified?: Date;
    }>;
    hasMore?: boolean;
    cursor?: string;
}

/**
 * Local filesystem storage driver
 */
export class LocalDriver implements StorageDriver {
    private basePath: string;
    private baseUrl: string;

    constructor(basePath: string = './storage', baseUrl: string = '/storage') {
        this.basePath = basePath;
        this.baseUrl = baseUrl;
    }

    private getFullPath(path: string): string {
        return `${this.basePath}/${path}`;
    }

    async put(path: string, content: Buffer | string): Promise<string> {
        const fullPath = this.getFullPath(path);
        const dir = fullPath.substring(0, fullPath.lastIndexOf('/'));

        // Ensure directory exists
        await Bun.spawn(['mkdir', '-p', dir]).exited;

        // Write file
        await Bun.write(fullPath, content);

        return path;
    }

    async get(path: string): Promise<Buffer | null> {
        const fullPath = this.getFullPath(path);
        const file = Bun.file(fullPath);

        if (!(await file.exists())) {
            return null;
        }

        const arrayBuffer = await file.arrayBuffer();
        return Buffer.from(arrayBuffer);
    }

    async delete(path: string): Promise<boolean> {
        const fullPath = this.getFullPath(path);
        const file = Bun.file(fullPath);

        // Check if file exists first
        if (!(await file.exists())) {
            return false;
        }

        try {
            await Bun.spawn(['rm', '-f', fullPath]).exited;
            return true;
        } catch {
            return false;
        }
    }

    async exists(path: string): Promise<boolean> {
        const fullPath = this.getFullPath(path);
        const file = Bun.file(fullPath);
        return file.exists();
    }

    async url(path: string): Promise<string> {
        return `${this.baseUrl}/${path}`;
    }

    async copy(from: string, to: string): Promise<boolean> {
        const content = await this.get(from);
        if (!content) return false;
        await this.put(to, content);
        return true;
    }

    async move(from: string, to: string): Promise<boolean> {
        const copied = await this.copy(from, to);
        if (!copied) return false;
        return this.delete(from);
    }

    async list(prefix?: string): Promise<ListResult> {
        const searchPath = prefix ? this.getFullPath(prefix) : this.basePath;
        const files: ListResult['files'] = [];

        try {
            const proc = Bun.spawn(['find', searchPath, '-type', 'f']);
            const output = await new Response(proc.stdout).text();
            const lines = output.trim().split('\n').filter(Boolean);

            for (const fullPath of lines) {
                const relativePath = fullPath.replace(`${this.basePath}/`, '');
                const file = Bun.file(fullPath);
                
                files.push({
                    path: relativePath,
                    size: file.size,
                    lastModified: new Date((await file.stat()).mtime),
                });
            }
        } catch {
            // Directory might not exist
        }

        return { files, hasMore: false };
    }
}
