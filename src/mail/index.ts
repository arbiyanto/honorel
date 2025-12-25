/**
 * Mail Manager
 * Facade for sending emails with driver abstraction
 */

import { type MailDriver, type MailMessage, type MailResult, LogDriver, ResendDriver, SmtpDriver, SesDriver } from './drivers';

export type { MailDriver, MailMessage, MailResult };

// Default mail driver
let mailDriver: MailDriver = new LogDriver();

/**
 * Set the mail driver
 */
export function setMailDriver(driver: MailDriver): void {
    mailDriver = driver;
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

        mailDriver = new SmtpDriver({
            host,
            port,
            secure: process.env.MAIL_ENCRYPTION === 'tls',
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

export { LogDriver, ResendDriver, SmtpDriver, SesDriver };
