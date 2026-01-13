import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { handleMailJob, Mail, type MailJobData } from '../src/mail';
import type { MessageSending, MessageSent } from '../src/mail/events';

describe('handleMailJob', () => {
    let logs: string[] = [];
    const originalLog = console.log;

    beforeEach(() => {
        logs = [];
        // Capture console.log output
        console.log = (...args: any[]) => {
            logs.push(args.map(String).join(' '));
        };
        // Restore mail to clean state
        Mail.restore();
    });

    afterEach(() => {
        console.log = originalLog;
        Mail.restore();
    });

    test('sends email via current driver', async () => {
        const jobData: MailJobData = {
            message: {
                to: 'test@example.com',
                subject: 'Test Subject',
                html: '<p>Hello</p>',
                text: 'Hello',
            },
        };

        await handleMailJob(jobData);

        const logOutput = logs.join('\n');
        expect(logOutput).toContain('[Mail Job] Processing email to: test@example.com');
        expect(logOutput).toContain('[Mail Job] Email sent successfully');
    });

    test('respects MailFake during testing', async () => {
        // Use MailFake
        const fake = Mail.fake();

        const jobData: MailJobData = {
            message: {
                to: 'user@example.com',
                subject: 'Fake Test',
                html: '<p>Fake content</p>',
            },
        };

        await handleMailJob(jobData);

        const logOutput = logs.join('\n');
        expect(logOutput).toContain('[Mail Job] Email sent successfully');
        
        // MailFake's send() method is called (it returns success)
        // The actual sending is mocked
    });

    test('emits MessageSending event', async () => {
        let sendingEventReceived = false;
        let receivedMessage: any = null;

        const unsubscribe = Mail.onSending((event: MessageSending) => {
            sendingEventReceived = true;
            receivedMessage = event.message;
        });

        const jobData: MailJobData = {
            message: {
                to: 'event@example.com',
                subject: 'Event Test',
                html: '<p>Event content</p>',
            },
        };

        await handleMailJob(jobData);

        expect(sendingEventReceived).toBe(true);
        expect(receivedMessage).not.toBeNull();
        expect(receivedMessage.to).toBe('event@example.com');
        expect(receivedMessage.subject).toBe('Event Test');

        unsubscribe();
    });

    test('emits MessageSent event after successful send', async () => {
        let sentEventReceived = false;
        let receivedResult: any = null;

        const unsubscribe = Mail.onSent((event: MessageSent) => {
            sentEventReceived = true;
            receivedResult = event.result;
        });

        const jobData: MailJobData = {
            message: {
                to: 'sent@example.com',
                subject: 'Sent Test',
                text: 'Sent content',
            },
        };

        await handleMailJob(jobData);

        expect(sentEventReceived).toBe(true);
        expect(receivedResult).not.toBeNull();
        expect(receivedResult.success).toBe(true);

        unsubscribe();
    });

    test('can cancel sending via MessageSending event', async () => {
        const unsubscribe = Mail.onSending((event: MessageSending) => {
            event.cancel();
        });

        const jobData: MailJobData = {
            message: {
                to: 'cancelled@example.com',
                subject: 'Cancel Test',
                text: 'This should be cancelled',
            },
        };

        await handleMailJob(jobData);

        const logOutput = logs.join('\n');
        expect(logOutput).toContain('[Mail Job] Email sending cancelled by event listener');
        expect(logOutput).not.toContain('[Mail Job] Email sent successfully');

        unsubscribe();
    });

    test('includes mailableClass in event mailable', async () => {
        let receivedMailable: any = null;

        const unsubscribe = Mail.onSending((event: MessageSending) => {
            receivedMailable = event.mailable;
        });

        const jobData: MailJobData = {
            message: {
                to: 'mailable@example.com',
                subject: 'Mailable Test',
                html: '<p>Content</p>',
            },
            mailableClass: 'WelcomeMail',
        };

        await handleMailJob(jobData);

        expect(receivedMailable).not.toBeNull();
        // The mailable should be a QueuedMailable wrapper
        expect(receivedMailable.getOriginalClassName()).toBe('WelcomeMail');

        unsubscribe();
    });

    test('handles array of recipients', async () => {
        const jobData: MailJobData = {
            message: {
                to: ['user1@example.com', 'user2@example.com'],
                subject: 'Multiple Recipients',
                text: 'Hello all',
            },
        };

        await handleMailJob(jobData);

        const logOutput = logs.join('\n');
        expect(logOutput).toContain('[Mail Job] Processing email to: user1@example.com, user2@example.com');
        expect(logOutput).toContain('[Mail Job] Email sent successfully');
    });

    test('preserves cc and bcc in QueuedMailable envelope', async () => {
        let receivedMailable: any = null;

        const unsubscribe = Mail.onSending((event: MessageSending) => {
            receivedMailable = event.mailable;
        });

        const jobData: MailJobData = {
            message: {
                to: 'main@example.com',
                cc: ['cc1@example.com', 'cc2@example.com'],
                bcc: 'bcc@example.com',
                subject: 'CC/BCC Test',
                text: 'Test content',
            },
        };

        await handleMailJob(jobData);

        expect(receivedMailable).not.toBeNull();
        const envelope = receivedMailable.envelope();
        expect(envelope.cc.length).toBe(2);
        expect(envelope.bcc.length).toBe(1);

        unsubscribe();
    });
});
