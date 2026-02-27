/**
 * Mail Manager
 * Facade for sending emails with driver abstraction and Mailable support
 */

import { type MailDriver, type MailMessage, type MailResult, LogDriver, ResendDriver, SmtpDriver, SesDriver } from './drivers';
import { PendingMail } from './PendingMail';
import { Mailable } from './mailables/Mailable';
import { MailEventEmitter, type MessageSendingListener, type MessageSentListener } from './events';
import type { AddressListInput } from './mailables';

// Re-export all types and classes
export type { MailDriver, MailMessage, MailResult };
export * from './mailables';
export { PendingMail } from './PendingMail';
export * from './events';
export * from './testing';
export * from './markdown';
export { registerMailJobHandler, handleMailJob, type MailJobData } from './jobs';

// Default mail driver
let mailDriver: MailDriver = new LogDriver();

// Fake driver for testing
let fakeDriver: import('./testing').MailFake | null = null;

// Event emitter instance
const eventEmitter = new MailEventEmitter();

/**
 * Set the mail driver
 */
export function setMailDriver(driver: MailDriver): void {
    mailDriver = driver;
}

/**
 * Get the current mail driver
 */
export function getMailDriver(): MailDriver {
    return mailDriver;
}

/**
 * Get the mail event emitter for internal use (e.g., by job handlers)
 * @internal
 */
export function getMailEventEmitter(): MailEventEmitter {
    return eventEmitter;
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
 * Legacy mail facade (for backward compatibility)
 */
export const mail = {
    async send(message: MailMessage): Promise<MailResult> {
        return mailDriver.send(message);
    },

    async sendText(to: string, subject: string, text: string): Promise<MailResult> {
        return mailDriver.send({ to, subject, text });
    },

    async sendHtml(to: string, subject: string, html: string): Promise<MailResult> {
        return mailDriver.send({ to, subject, html });
    },
};

/**
 * Mail - Laravel-style facade for sending emails
 * Supports both raw messages and Mailable classes
 * 
 * @example
 * // Using Mailable class
 * await Mail.to('user@example.com').send(new WelcomeMail(user));
 * 
 * // Queue for background sending
 * await Mail.to('user@example.com').queue(new WelcomeMail(user));
 * 
 * // Direct send with Mailable
 * await Mail.send(new WelcomeMail(user));
 */
export const Mail = {
    /**
     * Start a pending mail with primary recipients
     */
    to(address: AddressListInput): PendingMail {
        return new PendingMail(mailDriver, {
            emitSending: (e) => eventEmitter.emitSending(e),
            emitSent: (e) => eventEmitter.emitSent(e),
        }).to(address);
    },

    /**
     * Start a pending mail with CC recipients
     */
    cc(address: AddressListInput): PendingMail {
        return new PendingMail(mailDriver, {
            emitSending: (e) => eventEmitter.emitSending(e),
            emitSent: (e) => eventEmitter.emitSent(e),
        }).cc(address);
    },

    /**
     * Start a pending mail with BCC recipients
     */
    bcc(address: AddressListInput): PendingMail {
        return new PendingMail(mailDriver, {
            emitSending: (e) => eventEmitter.emitSending(e),
            emitSent: (e) => eventEmitter.emitSent(e),
        }).bcc(address);
    },

    /**
     * Send a Mailable directly
     */
    async send(mailable: Mailable): Promise<MailResult> {
        return new PendingMail(mailDriver, {
            emitSending: (e) => eventEmitter.emitSending(e),
            emitSent: (e) => eventEmitter.emitSent(e),
        }).send(mailable);
    },

    /**
     * Queue a Mailable for background sending
     */
    async queue(mailable: Mailable): Promise<string> {
        return new PendingMail(mailDriver, {
            emitSending: (e) => eventEmitter.emitSending(e),
            emitSent: (e) => eventEmitter.emitSent(e),
        }).queue(mailable);
    },

    /**
     * Register a listener for the MessageSending event
     */
    onSending(listener: MessageSendingListener): () => void {
        return eventEmitter.onSending(listener);
    },

    /**
     * Register a listener for the MessageSent event
     */
    onSent(listener: MessageSentListener): () => void {
        return eventEmitter.onSent(listener);
    },

    /**
     * Render a mailable to HTML (for preview)
     */
    async render(mailable: Mailable): Promise<string> {
        return mailable.render();
    },

    /**
     * Replace the mailer with a fake for testing
     * Returns the MailFake instance for assertions
     */
    fake(): import('./testing').MailFake {
        const { MailFake } = require('./testing');
        const fake = new MailFake() as import('./testing').MailFake;
        fakeDriver = fake;
        mailDriver = fake;
        return fake;
    },

    /**
     * Restore the real mailer after testing
     */
    restore(): void {
        fakeDriver = null;
        mailDriver = new LogDriver();
    },

    /**
     * Check if using fake driver
     */
    isFake(): boolean {
        return fakeDriver !== null;
    },
};

export { LogDriver, ResendDriver, SmtpDriver, SesDriver };
