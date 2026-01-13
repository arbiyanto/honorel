/**
 * Mail Events
 * Events dispatched during mail sending process
 */

import type { Mailable } from '../mailables/Mailable';
import type { MailMessage, MailResult } from '../drivers';

/**
 * Event dispatched before a message is sent
 * Listeners can call cancel() to prevent sending
 */
export interface MessageSending {
    readonly mailable: Mailable;
    readonly message: MailMessage;
    cancelled: boolean;
    cancel(): void;
}

/**
 * Event dispatched after a message is sent successfully
 */
export interface MessageSent {
    readonly mailable: Mailable;
    readonly message: MailMessage;
    readonly result: MailResult;
}

/**
 * Event listener types
 */
export type MessageSendingListener = (event: MessageSending) => void | boolean;
export type MessageSentListener = (event: MessageSent) => void;

/**
 * Simple event emitter for mail events
 */
export class MailEventEmitter {
    private sendingListeners: MessageSendingListener[] = [];
    private sentListeners: MessageSentListener[] = [];

    /**
     * Register a listener for the sending event
     */
    onSending(listener: MessageSendingListener): () => void {
        this.sendingListeners.push(listener);
        return () => {
            const index = this.sendingListeners.indexOf(listener);
            if (index > -1) {
                this.sendingListeners.splice(index, 1);
            }
        };
    }

    /**
     * Register a listener for the sent event
     */
    onSent(listener: MessageSentListener): () => void {
        this.sentListeners.push(listener);
        return () => {
            const index = this.sentListeners.indexOf(listener);
            if (index > -1) {
                this.sentListeners.splice(index, 1);
            }
        };
    }

    /**
     * Emit the sending event
     * Returns false if any listener cancelled the send
     */
    emitSending(event: MessageSending): boolean {
        for (const listener of this.sendingListeners) {
            const result = listener(event);
            if (result === false || event.cancelled) {
                return false;
            }
        }
        return true;
    }

    /**
     * Emit the sent event
     */
    emitSent(event: MessageSent): void {
        for (const listener of this.sentListeners) {
            try {
                listener(event);
            } catch (error) {
                console.error('[Mail] Error in sent event listener:', error);
            }
        }
    }

    /**
     * Remove all listeners
     */
    removeAllListeners(): void {
        this.sendingListeners = [];
        this.sentListeners = [];
    }
}
