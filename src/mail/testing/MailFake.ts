/**
 * MailFake - Testing utility for mail assertions
 * Allows testing mail sending without actually sending emails
 */

import { Mailable } from '../mailables/Mailable';
import type { MailMessage, MailResult, MailDriver } from '../drivers';

interface SentMailRecord {
    mailable: Mailable;
    message: MailMessage;
    timestamp: Date;
    queued: boolean;
}

export class MailFake implements MailDriver {
    private sentMails: SentMailRecord[] = [];
    private queuedMails: SentMailRecord[] = [];
    
    /**
     * Fake send - stores the mail for assertions
     */
    async send(_message: MailMessage): Promise<MailResult> {
        // This is called for raw messages, not Mailables
        return {
            success: true,
            messageId: `fake-${Date.now()}`,
        };
    }

    /**
     * Record a sent mailable
     */
    recordSent(mailable: Mailable, message: MailMessage): void {
        this.sentMails.push({
            mailable,
            message,
            timestamp: new Date(),
            queued: false,
        });
    }

    /**
     * Record a queued mailable
     */
    recordQueued(mailable: Mailable, message: MailMessage): void {
        this.queuedMails.push({
            mailable,
            message,
            timestamp: new Date(),
            queued: true,
        });
    }

    /**
     * Assert that a mailable was sent
     */
    assertSent<T extends Mailable>(
        mailableClass: new (...args: any[]) => T,
        callback?: (mailable: T, message: MailMessage) => boolean
    ): void {
        const matches = this.sentMails.filter(
            record => record.mailable instanceof mailableClass
        );

        if (matches.length === 0) {
            throw new Error(
                `Expected [${mailableClass.name}] to be sent, but it was not.`
            );
        }

        if (callback) {
            const found = matches.some(record => 
                callback(record.mailable as T, record.message)
            );
            if (!found) {
                throw new Error(
                    `Expected [${mailableClass.name}] matching callback was not sent.`
                );
            }
        }
    }

    /**
     * Assert that a mailable was queued
     */
    assertQueued<T extends Mailable>(
        mailableClass: new (...args: any[]) => T,
        callback?: (mailable: T, message: MailMessage) => boolean
    ): void {
        const matches = this.queuedMails.filter(
            record => record.mailable instanceof mailableClass
        );

        if (matches.length === 0) {
            throw new Error(
                `Expected [${mailableClass.name}] to be queued, but it was not.`
            );
        }

        if (callback) {
            const found = matches.some(record => 
                callback(record.mailable as T, record.message)
            );
            if (!found) {
                throw new Error(
                    `Expected [${mailableClass.name}] matching callback was not queued.`
                );
            }
        }
    }

    /**
     * Assert that a specific number of mails were sent
     */
    assertSentCount(count: number): void {
        if (this.sentMails.length !== count) {
            throw new Error(
                `Expected ${count} mails to be sent, but ${this.sentMails.length} were sent.`
            );
        }
    }

    /**
     * Assert that a specific number of mails were queued
     */
    assertQueuedCount(count: number): void {
        if (this.queuedMails.length !== count) {
            throw new Error(
                `Expected ${count} mails to be queued, but ${this.queuedMails.length} were queued.`
            );
        }
    }

    /**
     * Assert that nothing was sent
     */
    assertNothingSent(): void {
        if (this.sentMails.length > 0) {
            const names = this.sentMails
                .map(r => r.mailable.constructor.name)
                .join(', ');
            throw new Error(
                `Expected no mails to be sent, but [${names}] were sent.`
            );
        }
    }

    /**
     * Assert that nothing was queued
     */
    assertNothingQueued(): void {
        if (this.queuedMails.length > 0) {
            const names = this.queuedMails
                .map(r => r.mailable.constructor.name)
                .join(', ');
            throw new Error(
                `Expected no mails to be queued, but [${names}] were queued.`
            );
        }
    }

    /**
     * Get all sent mailables of a specific type
     */
    sent<T extends Mailable>(
        mailableClass: new (...args: any[]) => T
    ): { mailable: T; message: MailMessage }[] {
        return this.sentMails
            .filter(record => record.mailable instanceof mailableClass)
            .map(record => ({
                mailable: record.mailable as T,
                message: record.message,
            }));
    }

    /**
     * Get all queued mailables of a specific type
     */
    queued<T extends Mailable>(
        mailableClass: new (...args: any[]) => T
    ): { mailable: T; message: MailMessage }[] {
        return this.queuedMails
            .filter(record => record.mailable instanceof mailableClass)
            .map(record => ({
                mailable: record.mailable as T,
                message: record.message,
            }));
    }

    /**
     * Check if any mail was sent
     */
    hasSent(): boolean {
        return this.sentMails.length > 0;
    }

    /**
     * Check if any mail was queued
     */
    hasQueued(): boolean {
        return this.queuedMails.length > 0;
    }

    /**
     * Clear all recorded mails
     */
    reset(): void {
        this.sentMails = [];
        this.queuedMails = [];
    }
}
