/**
 * Mail Job Handler
 * Registers the mail:send job handler for queue processing
 */

import type { MailMessage } from './drivers';
import { getMailDriver, getMailEventEmitter } from './index';
import type { MessageSending, MessageSent } from './events';
import { Mailable } from './mailables/Mailable';
import { Envelope } from './mailables/Envelope';
import { Content } from './mailables/Content';
import { Address } from './mailables/Address';

/**
 * A simple Mailable wrapper for queued messages.
 * Since the original Mailable instance cannot be serialized, we create a
 * QueuedMailable that wraps the pre-built message for event emission purposes.
 */
class QueuedMailable extends Mailable {
    private builtMessage: MailMessage;
    private originalClassName: string;

    constructor(message: MailMessage, mailableClass?: string) {
        super();
        this.builtMessage = message;
        this.originalClassName = mailableClass || 'QueuedMailable';
    }

    envelope(): Envelope {
        // Reconstruct envelope from the built message
        const toAddresses = Array.isArray(this.builtMessage.to)
            ? this.builtMessage.to
            : [this.builtMessage.to];
        
        // Normalize cc and bcc to arrays
        const ccAddresses = this.builtMessage.cc
            ? (Array.isArray(this.builtMessage.cc) ? this.builtMessage.cc : [this.builtMessage.cc])
            : undefined;
        const bccAddresses = this.builtMessage.bcc
            ? (Array.isArray(this.builtMessage.bcc) ? this.builtMessage.bcc : [this.builtMessage.bcc])
            : undefined;
        
        return new Envelope({
            subject: this.builtMessage.subject || '',
            to: toAddresses.map(addr => Address.from(addr)),
            from: this.builtMessage.from,
            replyTo: this.builtMessage.replyTo,
            cc: ccAddresses?.map(addr => Address.from(addr)),
            bcc: bccAddresses?.map(addr => Address.from(addr)),
        });
    }

    content(): Content {
        return new Content({
            html: this.builtMessage.html,
            text: this.builtMessage.text,
        });
    }

    /**
     * Override build to return the pre-built message directly
     */
    async build(): Promise<MailMessage> {
        return this.builtMessage;
    }

    /**
     * Get the original mailable class name for debugging/logging purposes
     */
    getOriginalClassName(): string {
        return this.originalClassName;
    }
}

export interface MailJobData {
    /** The pre-built mail message to send */
    message: MailMessage;
    /**
     * The class name of the original Mailable that was queued.
     * Used for debugging/logging and to reconstruct a wrapper Mailable for events.
     * Note: The original Mailable instance is not serialized; only the built message is stored.
     */
    mailableClass?: string;
    /**
     * The queue connection to use (reserved for future use).
     * Currently not used by the handler as messages are processed on whatever
     * connection the worker is listening to.
     */
    connection?: string;
    /**
     * The queue name (reserved for future use).
     * Currently not used by the handler as messages are processed on whatever
     * queue the worker is listening to.
     */
    queue?: string;
}

/**
 * Handle mail:send jobs from the queue.
 * 
 * This function uses the current mail driver (via getMailDriver()) which ensures:
 * - MailFake is respected during testing
 * - MessageSending and MessageSent events are emitted for consistency with Mail.send()
 * 
 * Note: Since the original Mailable instance cannot be serialized across the queue,
 * we create a QueuedMailable wrapper around the pre-built message for event emission.
 */
export async function handleMailJob(data: MailJobData): Promise<void> {
    const { message, mailableClass } = data;
    
    console.log(`[Mail Job] Processing email to: ${Array.isArray(message.to) ? message.to.join(', ') : message.to}`);
    
    // Create a wrapper Mailable for event emission
    const mailable = new QueuedMailable(message, mailableClass);
    
    // Get the current driver (respects MailFake during testing)
    const driver = getMailDriver();
    
    // Get the event emitter for proper event emission
    const eventEmitter = getMailEventEmitter();
    
    // Create and emit sending event (can be cancelled by listeners)
    const sendingEvent: MessageSending = {
        mailable,
        message,
        cancelled: false,
        cancel() { this.cancelled = true; },
    };
    
    const shouldContinue = eventEmitter.emitSending(sendingEvent);
    if (!shouldContinue || sendingEvent.cancelled) {
        console.log('[Mail Job] Email sending cancelled by event listener');
        return;
    }
    
    // Send via driver (respects MailFake)
    const result = await driver.send(message);
    
    if (!result.success) {
        throw new Error(`Failed to send email: ${result.error}`);
    }
    
    // Emit sent event
    const sentEvent: MessageSent = {
        mailable,
        message,
        result,
    };
    eventEmitter.emitSent(sentEvent);
    
    console.log(`[Mail Job] Email sent successfully. MessageId: ${result.messageId}`);
}

/**
 * Register the mail:send job handler with the queue system
 */
export function registerMailJobHandler(): void {
    try {
        const { registerJobHandler } = require('../queue');
        registerJobHandler('mail:send', handleMailJob);
        console.log('[Mail] Registered mail:send job handler');
    } catch (error) {
        console.warn('[Mail] Could not register job handler - queue module not available');
    }
}
