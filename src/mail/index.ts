/**
 * Mail Manager
 * Facade for sending emails with driver abstraction
 */

import { type MailDriver, type MailMessage, type MailResult, LogDriver, ResendDriver, SmtpDriver, SesDriver } from './drivers';

export type { MailDriver, MailMessage, MailResult };

// ============================================
// Mailable Classes
// ============================================

/**
 * Envelope - Email metadata container
 */
export class Envelope {
    constructor(public options: {
        subject: string;
        tags?: string[];
        metadata?: Record<string, string>;
    }) {}
}

/**
 * Content - Email content container
 */
export class Content {
    constructor(
        public html?: string,
        public text?: string
    ) {}

    static html(html: string): Content {
        return new Content(html, undefined);
    }

    static text(text: string): Content {
        return new Content(undefined, text);
    }

    static htmlAndText(html: string, text: string): Content {
        return new Content(html, text);
    }
}

/**
 * Attachment - Email attachment
 */
export interface Attachment {
    filename: string;
    content: Buffer | string;
    contentType?: string;
}

/**
 * Mailable - Base class for email templates
 */
export abstract class Mailable {
    abstract envelope(): Envelope;
    abstract content(): Content;

    attachments?: Attachment[];

    addAttachment(attachment: Attachment): this {
        if (!this.attachments) this.attachments = [];
        this.attachments.push(attachment);
        return this;
    }
}

// Default mail driver
let mailDriver: MailDriver = new LogDriver();

/**
 * Set the mail driver
 */
export function setMailDriver(driver: MailDriver): void {
    mailDriver = driver;
}

export function getMailDriver(): MailDriver {
    return mailDriver;
}

// Global emitter instance for Mail events
import { MailEventEmitter } from './events';
const globalEmitter = new MailEventEmitter();

export function getMailEventEmitter(): MailEventEmitter {
    return globalEmitter;
}

/**
 * Configure mail from environment
 */
export function configureMailFromEnv(): void {
    const driver = process.env.MAIL_DRIVER || 'log';

    if (driver === 'resend') {
        const apiKey = process.env.RESEND_API_KEY;
        const from = process.env.MAIL_FROM_ADDRESS || 'onboarding@resend.dev';

        if (!apiKey) {
            console.warn('RESEND_API_KEY not set, falling back to log driver');
            mailDriver = new LogDriver();
        } else {
            mailDriver = new ResendDriver(apiKey, from);
        }
    } else if (driver === 'smtp' || driver === 'mailhog') {
        const host = process.env.MAIL_HOST || 'localhost';
        const port = parseInt(process.env.MAIL_PORT || '1025', 10);
        const from = process.env.MAIL_FROM_ADDRESS || 'noreply@example.com';

        // MAIL_ENCRYPTION=ssl → implicit TLS (secure: true, typically port 465)
        // MAIL_ENCRYPTION=tls → STARTTLS upgrade (secure: false, typically port 587/2525)
        // MAIL_ENCRYPTION not set → auto-detect based on port
        const encryption = process.env.MAIL_ENCRYPTION?.toLowerCase();
        const secure = encryption === 'ssl' || (encryption !== 'tls' && port === 465);

        mailDriver = new SmtpDriver({
            host,
            port,
            secure,
            auth: process.env.MAIL_USERNAME ? {
                user: process.env.MAIL_USERNAME,
                pass: process.env.MAIL_PASSWORD || '',
            } : undefined,
            from,
        });
    } else if (driver === 'ses' || driver === 'aws-ses') {
        const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'us-east-1';
        const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
        const from = process.env.MAIL_FROM_ADDRESS || 'noreply@example.com';

        mailDriver = new SesDriver({
            region,
            accessKeyId,
            secretAccessKey,
            from,
        });
    } else {
        mailDriver = new LogDriver();
    }
}

/**
 * Mail facade
 */
export const mail = {
    async send(message: MailMessage): Promise<MailResult> {
        return mailDriver.send(message);
    },

    /**
     * Send a simple text email
     */
    async sendText(to: string, subject: string, text: string): Promise<MailResult> {
        return mailDriver.send({ to, subject, text });
    },

    /**
     * Send an HTML email
     */
    async sendHtml(to: string, subject: string, html: string): Promise<MailResult> {
        return mailDriver.send({ to, subject, html });
    },
};

/**
 * Mail class - Facade for sending Mailable instances
 */
export class Mail {
    /**
     * Send a Mailable instance
     */
    static async send(mailable: Mailable, to: string | string[]): Promise<MailResult> {
        const envelope = mailable.envelope();
        const content = mailable.content();

        return mailDriver.send({
            to,
            subject: envelope.options.subject,
            html: content.html,
            text: content.text,
        });
    }

    /**
     * Send a Mailable to a single recipient
     */
    static to(to: string): MailBuilder {
        return new MailBuilder(to);
    }
}

/**
 * MailBuilder - Fluent interface for building emails
 */
class MailBuilder {
    constructor(private to: string) {}

    async send(mailable: Mailable): Promise<MailResult> {
        return Mail.send(mailable, this.to);
    }
}

/**
 * Register mail job handler for queue processing
 * This is a stub for queue-based mail handling
 */
export function registerMailJobHandler(): void {
    // Stub - can be implemented for queue-based mail processing
    console.log('[Mail] Job handler registered (stub)');
}

export { LogDriver, ResendDriver, SmtpDriver, SesDriver };
