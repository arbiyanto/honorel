import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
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
    }

    async send(message: MailMessage): Promise<MailResult> {
        try {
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
}
