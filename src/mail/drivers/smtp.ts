import nodemailer from 'nodemailer';
import type { MailDriver, MailMessage, MailResult } from './index';

export interface SmtpConfig {
    host: string;
    port: number;
    secure: boolean;
    auth?: {
        user: string;
        pass: string;
    };
    from?: string;
    tls?: {
        rejectUnauthorized?: boolean;
    };
}

export class SmtpDriver implements MailDriver {
    private transporter: nodemailer.Transporter;
    private defaultFrom: string;

    constructor(config: SmtpConfig) {
        this.defaultFrom = config.from || 'noreply@example.com';
        this.transporter = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            auth: config.auth,
            tls: config.tls,
        });
    }

    async send(message: MailMessage): Promise<MailResult> {
        try {
            const result = await this.transporter.sendMail({
                from: message.from || this.defaultFrom,
                to: message.to,
                subject: message.subject,
                text: message.text,
                html: message.html,
                replyTo: message.replyTo,
                cc: message.cc,
                bcc: message.bcc,
                headers: message.headers,
            });

            return {
                success: true,
                messageId: result.messageId,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }
}
