import { describe, test, expect } from 'bun:test';
import { Mailable, Envelope, Content, Address } from '../src/mail/mailables';
import { PendingMail } from '../src/mail/PendingMail';
import { LogDriver } from '../src/mail/drivers';

// Simple test mailable
class TestMailable extends Mailable {
    constructor(private message: string) {
        super();
    }

    envelope(): Envelope {
        return new Envelope({
            from: new Address('sender@example.com'),
            to: [new Address('default@example.com')],
            subject: 'Test Subject',
        });
    }

    content(): Content {
        return new Content({
            text: this.message,
        });
    }
}

describe('Mailable Reuse', () => {
    test('mailable instance can be reused without accumulating recipients', async () => {
        const driver = new LogDriver('noreply@example.com');
        const mailable = new TestMailable('Hello World');

        // Send to first recipient
        const pendingMail1 = new PendingMail(driver);
        pendingMail1.to('user1@example.com');
        const message1 = await (pendingMail1 as any).buildMessage(mailable);

        // Send to second recipient using the same mailable instance
        const pendingMail2 = new PendingMail(driver);
        pendingMail2.to('user2@example.com');
        const message2 = await (pendingMail2 as any).buildMessage(mailable);

        // First message should only have user1
        expect(message1.to).toContain('user1@example.com');
        expect(message1.to).not.toContain('user2@example.com');
        expect(message1.to.length).toBe(2); // default@example.com + user1@example.com

        // Second message should only have user2, not user1
        expect(message2.to).toContain('user2@example.com');
        expect(message2.to).not.toContain('user1@example.com');
        expect(message2.to.length).toBe(2); // default@example.com + user2@example.com
    });

    test('mailable instance can be reused with cc and bcc without accumulation', async () => {
        const driver = new LogDriver('noreply@example.com');
        const mailable = new TestMailable('Test');

        // First send with cc
        const pendingMail1 = new PendingMail(driver);
        pendingMail1.cc('cc1@example.com');
        const message1 = await (pendingMail1 as any).buildMessage(mailable);

        // Second send with different cc using same mailable
        const pendingMail2 = new PendingMail(driver);
        pendingMail2.cc('cc2@example.com');
        const message2 = await (pendingMail2 as any).buildMessage(mailable);

        // First message should only have cc1
        expect(message1.cc).toContain('cc1@example.com');
        expect(message1.cc).not.toContain('cc2@example.com');

        // Second message should only have cc2, not cc1
        expect(message2.cc).toContain('cc2@example.com');
        expect(message2.cc).not.toContain('cc1@example.com');
    });

    test('mailable instance can be reused with locale without mutation', async () => {
        const driver = new LogDriver('noreply@example.com');
        const mailable = new TestMailable('Test');

        // First send with locale
        const pendingMail1 = new PendingMail(driver);
        pendingMail1.locale('en');
        await (pendingMail1 as any).buildMessage(mailable);

        // Check that locale is not persisted on the mailable
        expect((mailable as any).locale).toBeUndefined();

        // Second send with different locale
        const pendingMail2 = new PendingMail(driver);
        pendingMail2.locale('es');
        await (pendingMail2 as any).buildMessage(mailable);

        // Check that locale is still not persisted
        expect((mailable as any).locale).toBeUndefined();
    });

    test('mailable properties are restored even if build throws error', async () => {
        class FailingMailable extends Mailable {
            envelope(): Envelope {
                return new Envelope({
                    from: new Address('sender@example.com'),
                    to: [new Address('default@example.com')],
                    subject: 'Test',
                });
            }

            content(): Content {
                throw new Error('Build failed');
            }
        }

        const driver = new LogDriver('noreply@example.com');
        const mailable = new FailingMailable();

        const pendingMail = new PendingMail(driver);
        pendingMail.to('user1@example.com');

        // Attempt to build (will throw)
        try {
            await (pendingMail as any).buildMessage(mailable);
        } catch (e) {
            // Expected to throw
        }

        // Check that the mailable state is still clean (no accumulated recipients)
        expect((mailable as any).additionalTo).toEqual([]);
    });
});
