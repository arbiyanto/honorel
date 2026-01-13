/**
 * PendingMail - Fluent builder for sending mail
 * Allows chaining: Mail.to(user).cc(admin).send(mailable)
 */

import { Address, AddressListInput, normalizeAddresses } from './mailables';
import { Mailable } from './mailables/Mailable';
import type { MailMessage, MailResult, MailDriver } from './drivers';
import type { MessageSending, MessageSent } from './events';

export class PendingMail {
    private toAddresses: Address[] = [];
    private ccAddresses: Address[] = [];
    private bccAddresses: Address[] = [];
    private localeValue?: string;
    private mailerInstance: MailDriver;
    private eventEmitter?: {
        emitSending: (event: MessageSending) => boolean;
        emitSent: (event: MessageSent) => void;
    };

    constructor(
        mailer: MailDriver,
        eventEmitter?: PendingMail['eventEmitter']
    ) {
        this.mailerInstance = mailer;
        this.eventEmitter = eventEmitter;
    }

    /**
     * Add primary recipients
     */
    to(address: AddressListInput): this {
        this.toAddresses.push(...normalizeAddresses(address));
        return this;
    }

    /**
     * Add CC recipients
     */
    cc(address: AddressListInput): this {
        this.ccAddresses.push(...normalizeAddresses(address));
        return this;
    }

    /**
     * Add BCC recipients
     */
    bcc(address: AddressListInput): this {
        this.bccAddresses.push(...normalizeAddresses(address));
        return this;
    }

    /**
     * Set locale for the mailable
     */
    locale(locale: string): this {
        this.localeValue = locale;
        return this;
    }

    /**
     * Build message from mailable with pending recipients
     */
    private async buildMessage(mailable: Mailable): Promise<MailMessage> {
        // Save original state to prevent mutation (clone arrays to avoid reference issues)
        const originalState = {
            additionalTo: [...(mailable as any).additionalTo],
            additionalCc: [...(mailable as any).additionalCc],
            additionalBcc: [...(mailable as any).additionalBcc],
            locale: (mailable as any).locale,
        };

        try {
            // Apply pending recipients to mailable
            if (this.toAddresses.length > 0) {
                mailable.to(this.toAddresses);
            }
            if (this.ccAddresses.length > 0) {
                mailable.cc(this.ccAddresses);
            }
            if (this.bccAddresses.length > 0) {
                mailable.bcc(this.bccAddresses);
            }
            if (this.localeValue) {
                mailable.withLocale(this.localeValue);
            }

            // Build the message
            const built = await mailable.build();
            
            // Convert to MailMessage format
            const message: MailMessage = {
                to: Array.isArray(built.to) ? built.to : [built.to].filter(Boolean) as string[],
                from: built.from,
                subject: built.subject,
                html: built.html,
                text: built.text,
                replyTo: built.replyTo,
                cc: built.cc,
                bcc: built.bcc,
            };

            return message;
        } finally {
            // Restore original state to prevent mutation
            (mailable as any).additionalTo = originalState.additionalTo;
            (mailable as any).additionalCc = originalState.additionalCc;
            (mailable as any).additionalBcc = originalState.additionalBcc;
            (mailable as any).locale = originalState.locale;
        }
    }

    /**
     * Send the mailable immediately
     */
    async send(mailable: Mailable): Promise<MailResult> {
        const message = await this.buildMessage(mailable);

        // Emit sending event (can cancel)
        if (this.eventEmitter) {
            const sendingEvent: MessageSending = {
                mailable,
                message,
                cancelled: false,
                cancel() { this.cancelled = true; },
            };
            
            const shouldContinue = this.eventEmitter.emitSending(sendingEvent);
            if (!shouldContinue || sendingEvent.cancelled) {
                return { success: false, error: 'Sending cancelled by event listener' };
            }
        }

        // Send via driver
        const result = await this.mailerInstance.send(message);

        // Emit sent event
        if (this.eventEmitter && result.success) {
            this.eventEmitter.emitSent({
                mailable,
                message,
                result,
            });
        }

        return result;
    }

    /**
     * Queue the mailable for later sending
     * Uses Honorel's queue system for background processing
     */
    async queue(mailable: Mailable): Promise<string> {
        // Build the message for queueing
        const message = await this.buildMessage(mailable);
        
        // Try to use the queue system if available
        try {
            const { queue } = await import('../queue');
            
            // Dispatch to queue with mail job type
            const jobId = await queue.dispatch('mail:send', {
                message,
                mailableClass: mailable.constructor.name,
                connection: mailable.connection,
                queue: mailable.queue,
            });
            
            return jobId;
        } catch {
            // Queue not available, fall back to sending immediately
            console.warn('[Mail] Queue not configured, sending immediately');
            const result = await this.send(mailable);
            return result.messageId || `sync-${Date.now()}`;
        }
    }

    /**
     * Queue the mailable with a delay
     */
    async later(delay: number | Date, mailable: Mailable): Promise<string> {
        mailable.withDelay(delay);
        
        // Build the message for queueing
        const message = await this.buildMessage(mailable);
        
        // Calculate delay in ms
        const delayMs = delay instanceof Date 
            ? Math.max(0, delay.getTime() - Date.now())
            : delay;
        
        try {
            const { queue } = await import('../queue');
            
            const jobId = await queue.dispatch('mail:send', {
                message,
                mailableClass: mailable.constructor.name,
                connection: mailable.connection,
                queue: mailable.queue,
            }, delayMs);
            
            return jobId;
        } catch {
            // Queue not available, use setTimeout as fallback
            console.warn('[Mail] Queue not configured, using setTimeout');
            
            return new Promise((resolve) => {
                setTimeout(async () => {
                    const result = await this.send(mailable);
                    resolve(result.messageId || `delayed-${Date.now()}`);
                }, delayMs);
            });
        }
    }
}
