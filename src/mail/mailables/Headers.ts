/**
 * Headers - Custom email headers
 * For custom headers like Message-ID, X-Custom-Header, etc.
 */

export interface HeadersOptions {
    /** Custom Message-ID */
    messageId?: string;
    /** Reference to previous messages (for threading) */
    references?: string[];
    /** Custom text headers (X-Custom-Header, etc.) */
    text?: Record<string, string>;
}

export class Headers {
    public readonly messageId?: string;
    public readonly references: string[];
    public readonly text: Record<string, string>;

    constructor(options: HeadersOptions = {}) {
        this.messageId = options.messageId;
        this.references = options.references || [];
        this.text = options.text || {};
    }

    /**
     * Create headers with just custom text headers
     */
    static custom(headers: Record<string, string>): Headers {
        return new Headers({ text: headers });
    }

    /**
     * Create headers with a custom Message-ID
     */
    static withMessageId(messageId: string): Headers {
        return new Headers({ messageId });
    }

    /**
     * Check if there are any headers defined
     */
    hasHeaders(): boolean {
        return !!(
            this.messageId ||
            this.references.length > 0 ||
            Object.keys(this.text).length > 0
        );
    }

    /**
     * Get all headers as a flat Record
     */
    toRecord(): Record<string, string> {
        const result: Record<string, string> = { ...this.text };
        
        if (this.messageId) {
            result['Message-ID'] = this.messageId;
        }
        
        if (this.references.length > 0) {
            result['References'] = this.references.join(' ');
        }
        
        return result;
    }

    /**
     * Merge with another Headers instance
     */
    merge(other: Headers): Headers {
        return new Headers({
            messageId: other.messageId || this.messageId,
            references: [...this.references, ...other.references],
            text: { ...this.text, ...other.text },
        });
    }
}
