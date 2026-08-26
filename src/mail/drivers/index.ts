/**
 * Mail Driver Interface
 */
export interface MailDriver {
    send(message: MailMessage): Promise<MailResult>;
}

export interface MailMessage {
    to: string | string[];
    from?: string;
    subject: string;
    text?: string;
    html?: string;
    replyTo?: string;
    cc?: string | string[];
    bcc?: string | string[];
    /**
     * Custom SMTP headers (e.g. List-Unsubscribe, List-Unsubscribe-Post).
     * Required by Gmail/Yahoo bulk-sender rules. SES needs a raw-MIME send
     * to carry these (see SesDriver); SMTP and Resend support them natively.
     */
    headers?: Record<string, string>;
}

export interface MailResult {
    success: boolean;
    messageId?: string;
    error?: string;
}

/**
 * Log driver - logs emails to console (for development)
 */
export class LogDriver implements MailDriver {
    private defaultFrom: string;

    constructor(defaultFrom: string = 'noreply@example.com') {
        this.defaultFrom = defaultFrom;
    }

    async send(message: MailMessage): Promise<MailResult> {
        const emailWithFrom = {
            ...message,
            from: message.from || this.defaultFrom,
        };
        console.log('[MAIL] Email sent (log driver):');
        console.log(JSON.stringify(emailWithFrom, null, 2));
        return {
            success: true,
            messageId: `log-${Date.now()}`,
        };
    }
}

/**
 * Resend driver - sends via Resend API
 */
export class ResendDriver implements MailDriver {
    private apiKey: string;
    private defaultFrom: string;

    constructor(apiKey: string, defaultFrom: string = 'onboarding@resend.dev') {
        this.apiKey = apiKey;
        this.defaultFrom = defaultFrom;
    }

    async send(message: MailMessage): Promise<MailResult> {
        try {
            const response = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    from: message.from || this.defaultFrom,
                    to: Array.isArray(message.to) ? message.to : [message.to],
                    subject: message.subject,
                    text: message.text,
                    html: message.html,
                    reply_to: message.replyTo,
                    cc: message.cc,
                    bcc: message.bcc,
                    headers: message.headers,
                }),
            });

            if (!response.ok) {
                const error = await response.text();
                return { success: false, error };
            }

            const result = await response.json() as { id: string };
            return { success: true, messageId: result.id };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }
}

export * from './smtp';
export * from './ses';
