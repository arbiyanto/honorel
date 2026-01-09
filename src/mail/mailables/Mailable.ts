/**
 * Mailable - Base class for all mail messages
 * Inspired by Laravel's Illuminate\Mail\Mailable
 */

import { Envelope } from './Envelope';
import { Content } from './Content';
import { Headers } from './Headers';
import { Attachment, ResolvedAttachment } from './Attachment';
import { Address, AddressListInput, normalizeAddresses } from './Address';
import type { MailMessage } from '../drivers';

/**
 * Interface for mailables that should be queued
 */
export interface ShouldQueue {
    readonly shouldQueue: true;
}

/**
 * Check if a mailable should be queued
 */
export function shouldQueue(mailable: Mailable): mailable is Mailable & ShouldQueue {
    return 'shouldQueue' in mailable && mailable.shouldQueue === true;
}

/**
 * Base abstract class for all mailables
 */
export abstract class Mailable {
    /** Queue connection name */
    public connection?: string;
    
    /** Queue name */
    public queue?: string;
    
    /** Delay before sending (ms or Date) */
    public delay?: number | Date;

    /** Locale for rendering */
    protected locale?: string;

    /** Additional recipients set via fluent methods */
    protected additionalTo: Address[] = [];
    protected additionalCc: Address[] = [];
    protected additionalBcc: Address[] = [];

    /**
     * Get the message envelope (subject, from, to, etc.)
     * Must be implemented by subclass
     */
    abstract envelope(): Envelope;

    /**
     * Get the message content (html, text, template)
     * Must be implemented by subclass
     */
    abstract content(): Content;

    /**
     * Get message attachments (optional)
     */
    attachments(): Attachment[] {
        return [];
    }

    /**
     * Get custom headers (optional)
     */
    headers(): Headers | null {
        return null;
    }

    /**
     * Set queue connection
     */
    onConnection(connection: string): this {
        this.connection = connection;
        return this;
    }

    /**
     * Set queue name
     */
    onQueue(queue: string): this {
        this.queue = queue;
        return this;
    }

    /**
     * Set delay before sending
     */
    withDelay(delay: number | Date): this {
        this.delay = delay;
        return this;
    }

    /**
     * Set locale for rendering
     */
    withLocale(locale: string): this {
        this.locale = locale;
        return this;
    }

    /**
     * Add additional recipients
     */
    to(address: AddressListInput): this {
        this.additionalTo.push(...normalizeAddresses(address));
        return this;
    }

    /**
     * Add additional CC recipients
     */
    cc(address: AddressListInput): this {
        this.additionalCc.push(...normalizeAddresses(address));
        return this;
    }

    /**
     * Add additional BCC recipients
     */
    bcc(address: AddressListInput): this {
        this.additionalBcc.push(...normalizeAddresses(address));
        return this;
    }

    /**
     * Resolve all attachments
     */
    protected async resolveAttachments(): Promise<ResolvedAttachment[]> {
        const attachments = this.attachments();
        return Promise.all(attachments.map(a => a.resolve()));
    }

    /**
     * Build the mailable into a MailMessage for sending
     */
    async build(): Promise<MailMessage & { 
        attachments?: ResolvedAttachment[];
        headers?: Record<string, string>;
        tags?: string[];
        metadata?: Record<string, string | number>;
    }> {
        const envelope = this.envelope();
        const content = this.content();
        const headers = this.headers();
        const attachments = await this.resolveAttachments();

        // Merge recipients
        const to = [...envelope.to, ...this.additionalTo];
        const cc = [...envelope.cc, ...this.additionalCc];
        const bcc = [...envelope.bcc, ...this.additionalBcc];

        // Render content
        const rendered = content.render();

        return {
            to: to.map(a => a.toString()),
            cc: cc.length > 0 ? cc.map(a => a.toString()) : undefined,
            bcc: bcc.length > 0 ? bcc.map(a => a.toString()) : undefined,
            from: envelope.from?.toString(),
            replyTo: envelope.replyTo?.toString(),
            subject: envelope.subject,
            html: rendered.html,
            text: rendered.text,
            attachments: attachments.length > 0 ? attachments : undefined,
            headers: headers?.toRecord(),
            tags: envelope.tags.length > 0 ? envelope.tags : undefined,
            metadata: Object.keys(envelope.metadata).length > 0 ? envelope.metadata : undefined,
        };
    }

    /**
     * Render the mailable to HTML (for preview)
     */
    async render(): Promise<string> {
        const message = await this.build();
        return message.html || message.text || '';
    }
}
