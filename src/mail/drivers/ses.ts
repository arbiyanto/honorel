import { SESClient, SendEmailCommand, SendRawEmailCommand } from '@aws-sdk/client-ses';
import nodemailer from 'nodemailer';
import type { MailDriver, MailMessage, MailResult } from './index';

export interface SesConfig {
    region: string;
    accessKeyId?: string;
    secretAccessKey?: string;
    from?: string;
}

export class SesDriver implements MailDriver {
    private client: SESClient;
    private defaultFrom: string;
    /**
     * Buffer-only nodemailer transporter used to COMPOSE raw RFC-822 messages
     * (never to send). SES's structured SendEmail API cannot carry custom
     * headers like List-Unsubscribe, so those sends must go out as raw MIME
     * via SendRawEmail.
     */
    private composer: nodemailer.Transporter;

    constructor(config: SesConfig) {
        this.defaultFrom = config.from || 'noreply@example.com';

        const sesConfig: any = {
            region: config.region,
        };

        if (config.accessKeyId && config.secretAccessKey) {
            sesConfig.credentials = {
                accessKeyId: config.accessKeyId,
                secretAccessKey: config.secretAccessKey,
            };
        }

        this.client = new SESClient(sesConfig);
        this.composer = nodemailer.createTransport({ streamTransport: true, buffer: true } as nodemailer.TransportOptions);
    }

    async send(message: MailMessage): Promise<MailResult> {
        try {
            // Custom headers (List-Unsubscribe etc.) require the raw-MIME API.
            if (message.headers && Object.keys(message.headers).length > 0) {
                return await this.sendRaw(message);
            }

            const command = new SendEmailCommand({
                Source: message.from || this.defaultFrom,
                Destination: {
                    ToAddresses: Array.isArray(message.to) ? message.to : [message.to],
                    CcAddresses: message.cc ? (Array.isArray(message.cc) ? message.cc : [message.cc]) : undefined,
                    BccAddresses: message.bcc ? (Array.isArray(message.bcc) ? message.bcc : [message.bcc]) : undefined,
                },
                Message: {
                    Subject: {
                        Data: message.subject,
                        Charset: 'UTF-8',
                    },
                    Body: {
                        Text: message.text ? { Data: message.text, Charset: 'UTF-8' } : undefined,
                        Html: message.html ? { Data: message.html, Charset: 'UTF-8' } : undefined,
                    },
                },
                ReplyToAddresses: message.replyTo ? [message.replyTo] : undefined,
            });

            const result = await this.client.send(command);

            return {
                success: true,
                messageId: result.MessageId,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }

    /**
     * Compose a full RFC-822 message with nodemailer (buffer transport, nothing
     * leaves the process) and hand it to SES SendRawEmail. This is the only SES
     * path that carries custom headers such as List-Unsubscribe.
     */
    private async sendRaw(message: MailMessage): Promise<MailResult> {
        try {
            const composed = await this.composer.sendMail({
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

            const rawMessage = (composed.message as Buffer).toString('utf-8');

            const command = new SendRawEmailCommand({
                RawMessage: { Data: rawMessage },
            });

            const result = await this.client.send(command);

            return {
                success: true,
                messageId: result.MessageId,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }
}
