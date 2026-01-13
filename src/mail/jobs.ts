/**
 * Mail Job Handler
 * Registers the mail:send job handler for queue processing
 */

import type { MailMessage } from './drivers';
import { mail } from './index';

export interface MailJobData {
    message: MailMessage;
    mailableClass?: string;
    connection?: string;
    queue?: string;
}

/**
 * Handle mail:send jobs from the queue
 */
export async function handleMailJob(data: MailJobData): Promise<void> {
    const { message } = data;
    
    console.log(`[Mail Job] Processing email to: ${Array.isArray(message.to) ? message.to.join(', ') : message.to}`);
    
    const result = await mail.send(message);
    
    if (!result.success) {
        throw new Error(`Failed to send email: ${result.error}`);
    }
    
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
