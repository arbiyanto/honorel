/**
 * Attachment - Email file attachment
 * Supports attachments from file paths, raw data, or storage
 */

import { readFile } from 'fs/promises';
import { basename } from 'path';

export interface ResolvedAttachment {
    content: Buffer;
    filename: string;
    contentType: string;
}

type AttachmentSource = 
    | { type: 'path'; path: string }
    | { type: 'data'; data: Buffer | (() => Buffer | Promise<Buffer>); name: string };

export class Attachment {
    private source: AttachmentSource;
    private filename?: string;
    private mime?: string;

    private constructor(source: AttachmentSource) {
        this.source = source;
    }

    /**
     * Create attachment from a file path
     */
    static fromPath(path: string): Attachment {
        return new Attachment({ type: 'path', path });
    }

    /**
     * Create attachment from raw data
     */
    static fromData(data: Buffer | (() => Buffer | Promise<Buffer>), name: string): Attachment {
        return new Attachment({ type: 'data', data, name });
    }

    /**
     * Create attachment from a base64 string
     */
    static fromBase64(base64: string, name: string): Attachment {
        return new Attachment({
            type: 'data',
            data: Buffer.from(base64, 'base64'),
            name,
        });
    }

    /**
     * Set the display filename
     */
    as(name: string): this {
        this.filename = name;
        return this;
    }

    /**
     * Set the MIME type
     */
    withMime(mime: string): this {
        this.mime = mime;
        return this;
    }

    /**
     * Get the filename for this attachment
     */
    getFilename(): string {
        if (this.filename) return this.filename;
        
        if (this.source.type === 'path') {
            return basename(this.source.path);
        }
        
        return this.source.name;
    }

    /**
     * Guess MIME type from filename
     */
    private guessMimeType(filename: string): string {
        const ext = filename.split('.').pop()?.toLowerCase();
        
        const mimeTypes: Record<string, string> = {
            'pdf': 'application/pdf',
            'doc': 'application/msword',
            'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xls': 'application/vnd.ms-excel',
            'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'png': 'image/png',
            'jpg': 'image/jpeg',
            'jpeg': 'image/jpeg',
            'gif': 'image/gif',
            'svg': 'image/svg+xml',
            'txt': 'text/plain',
            'html': 'text/html',
            'css': 'text/css',
            'js': 'application/javascript',
            'json': 'application/json',
            'xml': 'application/xml',
            'zip': 'application/zip',
            'csv': 'text/csv',
        };
        
        return ext ? (mimeTypes[ext] || 'application/octet-stream') : 'application/octet-stream';
    }

    /**
     * Resolve the attachment to its final form
     */
    async resolve(): Promise<ResolvedAttachment> {
        let content: Buffer;
        
        if (this.source.type === 'path') {
            content = await readFile(this.source.path);
        } else {
            const data = this.source.data;
            content = typeof data === 'function' ? await data() : data;
        }

        const filename = this.getFilename();
        const contentType = this.mime || this.guessMimeType(filename);

        return {
            content,
            filename,
            contentType,
        };
    }
}
