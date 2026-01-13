import { describe, test, expect, beforeEach } from 'bun:test';
import {
    Address,
    Envelope,
    Content,
    Headers,
    Attachment,
    Mailable,
    normalizeAddresses,
} from '../src/mail/mailables';
import { PendingMail } from '../src/mail/PendingMail';
import { MailFake } from '../src/mail/testing';
import { MailEventEmitter } from '../src/mail/events';
import { Markdown, markdown } from '../src/mail/markdown';
import { LogDriver } from '../src/mail/drivers';
import type { MailMessage, MailResult } from '../src/mail/drivers';

// Test Mailable implementation for testing
class TestMailable extends Mailable {
    constructor(
        private readonly toEmail: string,
        private readonly subjectLine: string,
        private readonly htmlContent: string
    ) {
        super();
    }

    envelope(): Envelope {
        return new Envelope({
            to: this.toEmail,
            subject: this.subjectLine,
            from: 'sender@example.com',
        });
    }

    content(): Content {
        return new Content({ html: this.htmlContent });
    }
}

// Mailable with all features for comprehensive testing
class FullFeaturedMailable extends Mailable {
    constructor(private readonly data: { name: string; email: string }) {
        super();
    }

    envelope(): Envelope {
        return new Envelope({
            to: this.data.email,
            subject: `Hello, ${this.data.name}`,
            from: { email: 'sender@example.com', name: 'Sender Name' },
            replyTo: 'reply@example.com',
            cc: 'cc@example.com',
            bcc: 'bcc@example.com',
            tags: ['welcome', 'onboarding'],
            metadata: { campaign: 'welcome-series', userId: 123 },
        });
    }

    content(): Content {
        return new Content({
            html: '<h1>Welcome, {{name}}!</h1>',
            text: 'Welcome, {{name}}!',
            with: { name: this.data.name },
        });
    }

    headers(): Headers {
        return new Headers({
            messageId: '<custom-id@example.com>',
            text: { 'X-Custom-Header': 'custom-value' },
        });
    }
}

describe('Address', () => {
    describe('constructor', () => {
        test('creates address with email only', () => {
            const addr = new Address('test@example.com');
            expect(addr.email).toBe('test@example.com');
            expect(addr.name).toBeUndefined();
        });

        test('creates address with email and name', () => {
            const addr = new Address('test@example.com', 'Test User');
            expect(addr.email).toBe('test@example.com');
            expect(addr.name).toBe('Test User');
        });
    });

    describe('from', () => {
        test('parses simple email string', () => {
            const addr = Address.from('user@example.com');
            expect(addr.email).toBe('user@example.com');
            expect(addr.name).toBeUndefined();
        });

        test('parses "Name <email>" format', () => {
            const addr = Address.from('John Doe <john@example.com>');
            expect(addr.email).toBe('john@example.com');
            expect(addr.name).toBe('John Doe');
        });

        test('returns same instance for Address input', () => {
            const original = new Address('test@example.com', 'Test');
            const result = Address.from(original);
            expect(result).toBe(original);
        });

        test('parses object with email and name', () => {
            const addr = Address.from({ email: 'obj@example.com', name: 'Object Name' });
            expect(addr.email).toBe('obj@example.com');
            expect(addr.name).toBe('Object Name');
        });
    });

    describe('fromArray', () => {
        test('converts array of mixed inputs', () => {
            const addresses = Address.fromArray([
                'simple@example.com',
                'Named <named@example.com>',
                { email: 'obj@example.com', name: 'Object' },
            ]);
            expect(addresses).toHaveLength(3);
            expect(addresses[0].email).toBe('simple@example.com');
            expect(addresses[1].email).toBe('named@example.com');
            expect(addresses[1].name).toBe('Named');
            expect(addresses[2].email).toBe('obj@example.com');
        });
    });

    describe('toString', () => {
        test('returns email only when no name', () => {
            const addr = new Address('test@example.com');
            expect(addr.toString()).toBe('test@example.com');
        });

        test('returns RFC 5322 format with name', () => {
            const addr = new Address('test@example.com', 'Test User');
            expect(addr.toString()).toBe('"Test User" <test@example.com>');
        });

        test('escapes quotes in name', () => {
            const addr = new Address('test@example.com', 'User "Quoted" Name');
            expect(addr.toString()).toBe('"User \\"Quoted\\" Name" <test@example.com>');
        });
    });

    describe('toEmail', () => {
        test('returns just the email', () => {
            const addr = new Address('test@example.com', 'Test User');
            expect(addr.toEmail()).toBe('test@example.com');
        });
    });

    describe('equals', () => {
        test('returns true for same email (case insensitive)', () => {
            const addr1 = new Address('Test@Example.com');
            const addr2 = new Address('test@example.com');
            expect(addr1.equals(addr2)).toBe(true);
        });

        test('returns false for different emails', () => {
            const addr1 = new Address('one@example.com');
            const addr2 = new Address('two@example.com');
            expect(addr1.equals(addr2)).toBe(false);
        });
    });
});

describe('normalizeAddresses', () => {
    test('returns empty array for undefined', () => {
        expect(normalizeAddresses(undefined)).toEqual([]);
    });

    test('normalizes single string', () => {
        const result = normalizeAddresses('test@example.com');
        expect(result).toHaveLength(1);
        expect(result[0].email).toBe('test@example.com');
    });

    test('normalizes array of strings', () => {
        const result = normalizeAddresses(['a@example.com', 'b@example.com']);
        expect(result).toHaveLength(2);
    });
});

describe('Envelope', () => {
    describe('constructor', () => {
        test('creates envelope with minimal options', () => {
            const envelope = new Envelope({ subject: 'Test Subject' });
            expect(envelope.subject).toBe('Test Subject');
            expect(envelope.to).toEqual([]);
        });

        test('creates envelope with full options', () => {
            const envelope = new Envelope({
                subject: 'Full Test',
                from: 'sender@example.com',
                to: 'recipient@example.com',
                cc: 'cc@example.com',
                bcc: 'bcc@example.com',
                replyTo: 'reply@example.com',
                tags: ['test'],
                metadata: { key: 'value' },
            });

            expect(envelope.subject).toBe('Full Test');
            expect(envelope.from?.email).toBe('sender@example.com');
            expect(envelope.to[0].email).toBe('recipient@example.com');
            expect(envelope.cc[0].email).toBe('cc@example.com');
            expect(envelope.bcc[0].email).toBe('bcc@example.com');
            expect(envelope.replyTo?.email).toBe('reply@example.com');
            expect(envelope.tags).toEqual(['test']);
            expect(envelope.metadata).toEqual({ key: 'value' });
        });
    });

    describe('hasRecipients', () => {
        test('returns false when no recipients', () => {
            const envelope = new Envelope({ subject: 'No Recipients' });
            expect(envelope.hasRecipients()).toBe(false);
        });

        test('returns true with to recipients', () => {
            const envelope = new Envelope({ subject: 'Test', to: 'test@example.com' });
            expect(envelope.hasRecipients()).toBe(true);
        });

        test('returns true with cc only', () => {
            const envelope = new Envelope({ subject: 'Test', cc: 'cc@example.com' });
            expect(envelope.hasRecipients()).toBe(true);
        });

        test('returns true with bcc only', () => {
            const envelope = new Envelope({ subject: 'Test', bcc: 'bcc@example.com' });
            expect(envelope.hasRecipients()).toBe(true);
        });
    });

    describe('getAllRecipients', () => {
        test('returns all recipients combined', () => {
            const envelope = new Envelope({
                subject: 'Test',
                to: 'to@example.com',
                cc: 'cc@example.com',
                bcc: 'bcc@example.com',
            });
            const all = envelope.getAllRecipients();
            expect(all).toHaveLength(3);
        });
    });

    describe('immutable methods', () => {
        test('withTo returns new envelope with added recipients', () => {
            const original = new Envelope({ subject: 'Test', to: 'first@example.com' });
            const updated = original.withTo('second@example.com');
            
            expect(original.to).toHaveLength(1);
            expect(updated.to).toHaveLength(2);
            expect(updated.to[1].email).toBe('second@example.com');
        });

        test('withCc returns new envelope with added CC', () => {
            const original = new Envelope({ subject: 'Test' });
            const updated = original.withCc('cc@example.com');
            
            expect(original.cc).toHaveLength(0);
            expect(updated.cc).toHaveLength(1);
        });

        test('withBcc returns new envelope with added BCC', () => {
            const original = new Envelope({ subject: 'Test' });
            const updated = original.withBcc('bcc@example.com');
            
            expect(original.bcc).toHaveLength(0);
            expect(updated.bcc).toHaveLength(1);
        });

        test('withFrom returns new envelope with different sender', () => {
            const original = new Envelope({ subject: 'Test', from: 'old@example.com' });
            const updated = original.withFrom('new@example.com');
            
            expect(original.from?.email).toBe('old@example.com');
            expect(updated.from?.email).toBe('new@example.com');
        });
    });
});

describe('Content', () => {
    describe('constructor', () => {
        test('creates content with html', () => {
            const content = new Content({ html: '<h1>Hello</h1>' });
            expect(content.html).toBe('<h1>Hello</h1>');
        });

        test('creates content with text', () => {
            const content = new Content({ text: 'Hello' });
            expect(content.text).toBe('Hello');
        });

        test('creates content with view', () => {
            const content = new Content({ view: 'emails.welcome' });
            expect(content.view).toBe('emails.welcome');
        });

        test('creates content with data', () => {
            const content = new Content({ html: 'test', with: { name: 'John' } });
            expect(content.data).toEqual({ name: 'John' });
        });
    });

    describe('static factories', () => {
        test('html creates Content with HTML', () => {
            const content = Content.html('<p>Test</p>');
            expect(content.html).toBe('<p>Test</p>');
        });

        test('text creates Content with plain text', () => {
            const content = Content.text('Plain text');
            expect(content.text).toBe('Plain text');
        });

        test('htmlAndText creates Content with both', () => {
            const content = Content.htmlAndText('<p>HTML</p>', 'Text');
            expect(content.html).toBe('<p>HTML</p>');
            expect(content.text).toBe('Text');
        });

        test('view creates Content with template', () => {
            const content = Content.view('emails.welcome', { name: 'John' });
            expect(content.view).toBe('emails.welcome');
            expect(content.data).toEqual({ name: 'John' });
        });

        test('markdown creates Content from markdown', () => {
            const content = Content.markdown('# Hello **World**');
            expect(content.html).toContain('<h1>');
            expect(content.html).toContain('<strong>');
            expect(content.text).toContain('Hello');
        });
    });

    describe('hasContent', () => {
        test('returns false for empty content', () => {
            const content = new Content({});
            expect(content.hasContent()).toBe(false);
        });

        test('returns true with html', () => {
            const content = new Content({ html: '<p>Test</p>' });
            expect(content.hasContent()).toBe(true);
        });

        test('returns true with text', () => {
            const content = new Content({ text: 'Test' });
            expect(content.hasContent()).toBe(true);
        });

        test('returns true with view', () => {
            const content = new Content({ view: 'template' });
            expect(content.hasContent()).toBe(true);
        });
    });

    describe('render', () => {
        test('interpolates simple variables', () => {
            const content = new Content({
                html: '<p>Hello, {{name}}!</p>',
                with: { name: 'World' },
            });
            const rendered = content.render();
            expect(rendered.html).toBe('<p>Hello, World!</p>');
        });

        test('interpolates nested variables', () => {
            const content = new Content({
                html: '<p>User: {{user.name}}</p>',
                with: { user: { name: 'John' } },
            });
            const rendered = content.render();
            expect(rendered.html).toBe('<p>User: John</p>');
        });

        test('handles missing variables gracefully', () => {
            const content = new Content({
                html: '<p>Hello, {{missing}}!</p>',
            });
            const rendered = content.render();
            expect(rendered.html).toBe('<p>Hello, !</p>');
        });

        test('merges additional data during render', () => {
            const content = new Content({
                html: '<p>{{greeting}}, {{name}}!</p>',
                with: { greeting: 'Hello' },
            });
            const rendered = content.render({ name: 'World' });
            expect(rendered.html).toBe('<p>Hello, World!</p>');
        });
    });
});

describe('Headers', () => {
    describe('constructor', () => {
        test('creates empty headers', () => {
            const headers = new Headers();
            expect(headers.messageId).toBeUndefined();
            expect(headers.references).toEqual([]);
            expect(headers.text).toEqual({});
        });

        test('creates headers with messageId', () => {
            const headers = new Headers({ messageId: '<id@example.com>' });
            expect(headers.messageId).toBe('<id@example.com>');
        });

        test('creates headers with references', () => {
            const headers = new Headers({ references: ['<ref1@example.com>', '<ref2@example.com>'] });
            expect(headers.references).toEqual(['<ref1@example.com>', '<ref2@example.com>']);
        });

        test('creates headers with custom text headers', () => {
            const headers = new Headers({ text: { 'X-Custom': 'value' } });
            expect(headers.text['X-Custom']).toBe('value');
        });
    });

    describe('static factories', () => {
        test('custom creates Headers with text headers', () => {
            const headers = Headers.custom({ 'X-Priority': '1' });
            expect(headers.text['X-Priority']).toBe('1');
        });

        test('withMessageId creates Headers with messageId', () => {
            const headers = Headers.withMessageId('<custom-id@example.com>');
            expect(headers.messageId).toBe('<custom-id@example.com>');
        });
    });

    describe('hasHeaders', () => {
        test('returns false for empty headers', () => {
            const headers = new Headers();
            expect(headers.hasHeaders()).toBe(false);
        });

        test('returns true with messageId', () => {
            const headers = new Headers({ messageId: '<id@example.com>' });
            expect(headers.hasHeaders()).toBe(true);
        });

        test('returns true with references', () => {
            const headers = new Headers({ references: ['<ref@example.com>'] });
            expect(headers.hasHeaders()).toBe(true);
        });

        test('returns true with text headers', () => {
            const headers = new Headers({ text: { 'X-Custom': 'value' } });
            expect(headers.hasHeaders()).toBe(true);
        });
    });

    describe('toRecord', () => {
        test('returns flat record of all headers', () => {
            const headers = new Headers({
                messageId: '<id@example.com>',
                references: ['<ref1@example.com>', '<ref2@example.com>'],
                text: { 'X-Custom': 'value' },
            });
            const record = headers.toRecord();
            expect(record['Message-ID']).toBe('<id@example.com>');
            expect(record['References']).toBe('<ref1@example.com> <ref2@example.com>');
            expect(record['X-Custom']).toBe('value');
        });
    });

    describe('merge', () => {
        test('merges two Headers instances', () => {
            const h1 = new Headers({ messageId: '<id1@example.com>', text: { 'X-A': 'a' } });
            const h2 = new Headers({ references: ['<ref@example.com>'], text: { 'X-B': 'b' } });
            const merged = h1.merge(h2);

            expect(merged.messageId).toBe('<id1@example.com>');
            expect(merged.references).toEqual(['<ref@example.com>']);
            expect(merged.text).toEqual({ 'X-A': 'a', 'X-B': 'b' });
        });

        test('second headers messageId overrides first', () => {
            const h1 = new Headers({ messageId: '<id1@example.com>' });
            const h2 = new Headers({ messageId: '<id2@example.com>' });
            const merged = h1.merge(h2);
            expect(merged.messageId).toBe('<id2@example.com>');
        });
    });
});

describe('Attachment', () => {
    describe('fromPath', () => {
        test('creates attachment from file path', async () => {
            // Create a temporary test file
            const testPath = '/tmp/test-attachment.txt';
            await Bun.write(testPath, 'Test content');

            try {
                const attachment = Attachment.fromPath(testPath);
                const resolved = await attachment.resolve();

                expect(resolved.filename).toBe('test-attachment.txt');
                expect(resolved.content.toString()).toBe('Test content');
                expect(resolved.contentType).toBe('text/plain');
            } finally {
                // Clean up temporary file
                const fs = await import('fs/promises');
                await fs.unlink(testPath).catch(() => {});
            }
        });
    });

    describe('fromData', () => {
        test('creates attachment from buffer', async () => {
            const data = Buffer.from('Binary content');
            const attachment = Attachment.fromData(data, 'file.bin');
            const resolved = await attachment.resolve();

            expect(resolved.filename).toBe('file.bin');
            expect(resolved.content).toEqual(data);
        });

        test('creates attachment from function', async () => {
            const attachment = Attachment.fromData(
                () => Buffer.from('Lazy content'),
                'lazy.txt'
            );
            const resolved = await attachment.resolve();

            expect(resolved.content.toString()).toBe('Lazy content');
        });

        test('creates attachment from async function', async () => {
            const attachment = Attachment.fromData(
                async () => Buffer.from('Async content'),
                'async.txt'
            );
            const resolved = await attachment.resolve();

            expect(resolved.content.toString()).toBe('Async content');
        });
    });

    describe('fromBase64', () => {
        test('creates attachment from base64 string', async () => {
            const base64 = Buffer.from('Hello World').toString('base64');
            const attachment = Attachment.fromBase64(base64, 'hello.txt');
            const resolved = await attachment.resolve();

            expect(resolved.content.toString()).toBe('Hello World');
        });
    });

    describe('as', () => {
        test('sets custom filename', async () => {
            const data = Buffer.from('content');
            const attachment = Attachment.fromData(data, 'original.txt').as('renamed.txt');
            const resolved = await attachment.resolve();

            expect(resolved.filename).toBe('renamed.txt');
        });
    });

    describe('withMime', () => {
        test('sets custom MIME type', async () => {
            const data = Buffer.from('content');
            const attachment = Attachment.fromData(data, 'file').withMime('application/custom');
            const resolved = await attachment.resolve();

            expect(resolved.contentType).toBe('application/custom');
        });
    });

    describe('MIME type guessing', () => {
        test('guesses PDF type', async () => {
            const attachment = Attachment.fromData(Buffer.from(''), 'doc.pdf');
            const resolved = await attachment.resolve();
            expect(resolved.contentType).toBe('application/pdf');
        });

        test('guesses PNG type', async () => {
            const attachment = Attachment.fromData(Buffer.from(''), 'image.png');
            const resolved = await attachment.resolve();
            expect(resolved.contentType).toBe('image/png');
        });

        test('guesses JPEG type', async () => {
            const attachment = Attachment.fromData(Buffer.from(''), 'photo.jpg');
            const resolved = await attachment.resolve();
            expect(resolved.contentType).toBe('image/jpeg');
        });

        test('defaults to octet-stream for unknown types', async () => {
            const attachment = Attachment.fromData(Buffer.from(''), 'file.unknown');
            const resolved = await attachment.resolve();
            expect(resolved.contentType).toBe('application/octet-stream');
        });
    });
});

describe('Mailable', () => {
    describe('build', () => {
        test('builds mail message from envelope and content', async () => {
            const mailable = new TestMailable(
                'recipient@example.com',
                'Test Subject',
                '<h1>Hello</h1>'
            );
            const message = await mailable.build();

            expect(message.to).toContain('recipient@example.com');
            expect(message.subject).toBe('Test Subject');
            expect(message.html).toBe('<h1>Hello</h1>');
            expect(message.from).toBe('sender@example.com');
        });

        test('builds message with all envelope options', async () => {
            const mailable = new FullFeaturedMailable({ name: 'John', email: 'john@example.com' });
            const message = await mailable.build();

            expect(message.to).toContain('john@example.com');
            expect(message.subject).toBe('Hello, John');
            expect(message.from).toBe('"Sender Name" <sender@example.com>');
            expect(message.replyTo).toBe('reply@example.com');
            expect(message.cc).toContain('cc@example.com');
            expect(message.bcc).toContain('bcc@example.com');
            expect(message.tags).toEqual(['welcome', 'onboarding']);
            expect(message.metadata).toEqual({ campaign: 'welcome-series', userId: 123 });
        });

        test('builds message with rendered content', async () => {
            const mailable = new FullFeaturedMailable({ name: 'John', email: 'john@example.com' });
            const message = await mailable.build();

            expect(message.html).toBe('<h1>Welcome, John!</h1>');
            expect(message.text).toBe('Welcome, John!');
        });

        test('builds message with custom headers', async () => {
            const mailable = new FullFeaturedMailable({ name: 'John', email: 'john@example.com' });
            const message = await mailable.build();

            expect(message.headers?.['Message-ID']).toBe('<custom-id@example.com>');
            expect(message.headers?.['X-Custom-Header']).toBe('custom-value');
        });
    });

    describe('fluent methods', () => {
        test('to adds additional recipients', async () => {
            const mailable = new TestMailable('first@example.com', 'Test', '<p>Hi</p>');
            mailable.to('second@example.com');
            const message = await mailable.build();

            expect(message.to).toHaveLength(2);
            expect(message.to).toContain('first@example.com');
            expect(message.to).toContain('second@example.com');
        });

        test('cc adds CC recipients', async () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            mailable.cc('cc@example.com');
            const message = await mailable.build();

            expect(message.cc).toContain('cc@example.com');
        });

        test('bcc adds BCC recipients', async () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            mailable.bcc('bcc@example.com');
            const message = await mailable.build();

            expect(message.bcc).toContain('bcc@example.com');
        });

        test('onConnection sets queue connection', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            mailable.onConnection('redis');
            expect(mailable.connection).toBe('redis');
        });

        test('onQueue sets queue name', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            mailable.onQueue('emails');
            expect(mailable.queue).toBe('emails');
        });

        test('withDelay sets delay', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            mailable.withDelay(5000);
            expect(mailable.delay).toBe(5000);
        });

        test('withDelay accepts Date', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            const date = new Date('2025-01-01');
            mailable.withDelay(date);
            expect(mailable.delay).toBe(date);
        });
    });

    describe('render', () => {
        test('renders mailable to HTML string', async () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<h1>Hello</h1>');
            const html = await mailable.render();
            expect(html).toBe('<h1>Hello</h1>');
        });

        test('renders mailable with text fallback', async () => {
            class TextOnlyMailable extends Mailable {
                envelope() {
                    return new Envelope({ subject: 'Test', to: 'test@example.com' });
                }
                content() {
                    return new Content({ text: 'Plain text only' });
                }
            }
            const mailable = new TextOnlyMailable();
            const result = await mailable.render();
            expect(result).toBe('Plain text only');
        });
    });
});

describe('PendingMail', () => {
    let driver: LogDriver;
    let sentMessages: MailMessage[];

    beforeEach(() => {
        sentMessages = [];
        driver = {
            async send(message: MailMessage): Promise<MailResult> {
                sentMessages.push(message);
                return { success: true, messageId: `test-${Date.now()}` };
            }
        } as LogDriver;
    });

    describe('fluent builder', () => {
        test('to adds recipients', async () => {
            const pending = new PendingMail(driver);
            pending.to('recipient@example.com');
            await pending.send(new TestMailable('original@example.com', 'Test', '<p>Hi</p>'));

            expect(sentMessages[0].to).toContain('recipient@example.com');
            expect(sentMessages[0].to).toContain('original@example.com');
        });

        test('cc adds CC recipients', async () => {
            const pending = new PendingMail(driver);
            pending.cc('cc@example.com');
            await pending.send(new TestMailable('to@example.com', 'Test', '<p>Hi</p>'));

            expect(sentMessages[0].cc).toContain('cc@example.com');
        });

        test('bcc adds BCC recipients', async () => {
            const pending = new PendingMail(driver);
            pending.bcc('bcc@example.com');
            await pending.send(new TestMailable('to@example.com', 'Test', '<p>Hi</p>'));

            expect(sentMessages[0].bcc).toContain('bcc@example.com');
        });

        test('supports method chaining', async () => {
            const pending = new PendingMail(driver)
                .to('to@example.com')
                .cc('cc@example.com')
                .bcc('bcc@example.com');

            await pending.send(new TestMailable('main@example.com', 'Test', '<p>Hi</p>'));

            expect(sentMessages[0].to).toContain('to@example.com');
            expect(sentMessages[0].cc).toContain('cc@example.com');
            expect(sentMessages[0].bcc).toContain('bcc@example.com');
        });
    });

    describe('send', () => {
        test('sends mailable via driver', async () => {
            const pending = new PendingMail(driver);
            const result = await pending.send(new TestMailable('to@example.com', 'Test', '<p>Hi</p>'));

            expect(result.success).toBe(true);
            expect(sentMessages).toHaveLength(1);
        });
    });
});

describe('MailFake', () => {
    let fake: MailFake;

    beforeEach(() => {
        fake = new MailFake();
    });

    describe('send', () => {
        test('returns successful result', async () => {
            const result = await fake.send({
                to: 'test@example.com',
                subject: 'Test',
                text: 'Hello',
            });

            expect(result.success).toBe(true);
            expect(result.messageId).toBeDefined();
        });
    });

    describe('recordSent', () => {
        test('records sent mailables', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            fake.recordSent(mailable, { to: 'to@example.com', subject: 'Test' });

            expect(fake.hasSent()).toBe(true);
        });
    });

    describe('assertSent', () => {
        test('passes when mailable was sent', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            fake.recordSent(mailable, { to: 'to@example.com', subject: 'Test' });

            expect(() => fake.assertSent(TestMailable)).not.toThrow();
        });

        test('fails when mailable was not sent', () => {
            expect(() => fake.assertSent(TestMailable)).toThrow('Expected [TestMailable] to be sent');
        });

        test('supports callback for additional assertions', () => {
            const mailable = new TestMailable('specific@example.com', 'Test', '<p>Hi</p>');
            fake.recordSent(mailable, { to: 'specific@example.com', subject: 'Test' });

            expect(() => {
                fake.assertSent(TestMailable, (_m, msg) => 
                    msg.to === 'specific@example.com' || (Array.isArray(msg.to) && msg.to.includes('specific@example.com'))
                );
            }).not.toThrow();
        });

        test('fails when callback returns false', () => {
            const mailable = new TestMailable('wrong@example.com', 'Test', '<p>Hi</p>');
            fake.recordSent(mailable, { to: 'wrong@example.com', subject: 'Test' });

            expect(() => {
                fake.assertSent(TestMailable, (_m, msg) => msg.to === 'specific@example.com');
            }).toThrow('matching callback was not sent');
        });
    });

    describe('assertQueued', () => {
        test('passes when mailable was queued', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            fake.recordQueued(mailable, { to: 'to@example.com', subject: 'Test' });

            expect(() => fake.assertQueued(TestMailable)).not.toThrow();
        });

        test('fails when mailable was not queued', () => {
            expect(() => fake.assertQueued(TestMailable)).toThrow('Expected [TestMailable] to be queued');
        });
    });

    describe('assertSentCount', () => {
        test('passes with correct count', () => {
            fake.recordSent(new TestMailable('a@ex.com', 'T', '<p>1</p>'), { to: 'a@ex.com', subject: 'T' });
            fake.recordSent(new TestMailable('b@ex.com', 'T', '<p>2</p>'), { to: 'b@ex.com', subject: 'T' });

            expect(() => fake.assertSentCount(2)).not.toThrow();
        });

        test('fails with incorrect count', () => {
            fake.recordSent(new TestMailable('a@ex.com', 'T', '<p>1</p>'), { to: 'a@ex.com', subject: 'T' });

            expect(() => fake.assertSentCount(2)).toThrow('Expected 2 mails to be sent, but 1 were sent');
        });
    });

    describe('assertQueuedCount', () => {
        test('passes with correct count', () => {
            fake.recordQueued(new TestMailable('a@ex.com', 'T', '<p>1</p>'), { to: 'a@ex.com', subject: 'T' });

            expect(() => fake.assertQueuedCount(1)).not.toThrow();
        });

        test('fails with incorrect count', () => {
            expect(() => fake.assertQueuedCount(1)).toThrow('Expected 1 mails to be queued, but 0 were queued');
        });
    });

    describe('assertNothingSent', () => {
        test('passes when nothing sent', () => {
            expect(() => fake.assertNothingSent()).not.toThrow();
        });

        test('fails when something was sent', () => {
            fake.recordSent(new TestMailable('a@ex.com', 'T', '<p>1</p>'), { to: 'a@ex.com', subject: 'T' });
            expect(() => fake.assertNothingSent()).toThrow('Expected no mails to be sent');
        });
    });

    describe('assertNothingQueued', () => {
        test('passes when nothing queued', () => {
            expect(() => fake.assertNothingQueued()).not.toThrow();
        });

        test('fails when something was queued', () => {
            fake.recordQueued(new TestMailable('a@ex.com', 'T', '<p>1</p>'), { to: 'a@ex.com', subject: 'T' });
            expect(() => fake.assertNothingQueued()).toThrow('Expected no mails to be queued');
        });
    });

    describe('sent', () => {
        test('returns sent mailables of specific type', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            fake.recordSent(mailable, { to: 'to@example.com', subject: 'Test' });

            const sent = fake.sent(TestMailable);
            expect(sent).toHaveLength(1);
            expect(sent[0].mailable).toBe(mailable);
        });

        test('returns empty array when none sent', () => {
            const sent = fake.sent(TestMailable);
            expect(sent).toEqual([]);
        });
    });

    describe('queued', () => {
        test('returns queued mailables of specific type', () => {
            const mailable = new TestMailable('to@example.com', 'Test', '<p>Hi</p>');
            fake.recordQueued(mailable, { to: 'to@example.com', subject: 'Test' });

            const queued = fake.queued(TestMailable);
            expect(queued).toHaveLength(1);
            expect(queued[0].mailable).toBe(mailable);
        });
    });

    describe('reset', () => {
        test('clears all recorded mails', () => {
            fake.recordSent(new TestMailable('a@ex.com', 'T', '<p>1</p>'), { to: 'a@ex.com', subject: 'T' });
            fake.recordQueued(new TestMailable('b@ex.com', 'T', '<p>2</p>'), { to: 'b@ex.com', subject: 'T' });

            fake.reset();

            expect(fake.hasSent()).toBe(false);
            expect(fake.hasQueued()).toBe(false);
        });
    });
});

describe('Markdown', () => {
    describe('toHtml', () => {
        test('converts headings', () => {
            const md = new Markdown({ styled: false });
            expect(md.toHtml('# Heading 1')).toContain('<h1>Heading 1</h1>');
            expect(md.toHtml('## Heading 2')).toContain('<h2>Heading 2</h2>');
            expect(md.toHtml('### Heading 3')).toContain('<h3>Heading 3</h3>');
        });

        test('converts bold text', () => {
            const md = new Markdown({ styled: false });
            expect(md.toHtml('**bold**')).toContain('<strong>bold</strong>');
            expect(md.toHtml('__bold__')).toContain('<strong>bold</strong>');
        });

        test('converts italic text', () => {
            const md = new Markdown({ styled: false });
            expect(md.toHtml('*italic*')).toContain('<em>italic</em>');
            expect(md.toHtml('_italic_')).toContain('<em>italic</em>');
        });

        test('converts links', () => {
            const md = new Markdown({ styled: false });
            const html = md.toHtml('[Click here](https://example.com)');
            expect(html).toContain('<a href="https://example.com"');
            expect(html).toContain('Click here</a>');
        });

        test('converts inline code', () => {
            const md = new Markdown({ styled: false });
            const html = md.toHtml('Use `code` here');
            expect(html).toContain('<code');
            expect(html).toContain('code</code>');
        });

        test('converts blockquotes', () => {
            const md = new Markdown({ styled: false });
            const html = md.toHtml('> This is a quote');
            expect(html).toContain('<blockquote');
            expect(html).toContain('This is a quote</blockquote>');
        });

        test('escapes HTML entities', () => {
            const md = new Markdown({ styled: false });
            const html = md.toHtml('<script>alert("xss")</script>');
            expect(html).not.toContain('<script>');
            expect(html).toContain('&lt;script&gt;');
        });

        test('wraps with styles by default', () => {
            const md = new Markdown();
            const html = md.toHtml('Test');
            expect(html).toContain('font-family:');
        });

        test('skips styles when disabled', () => {
            const md = new Markdown({ styled: false });
            const html = md.toHtml('Test');
            expect(html).not.toContain('font-family:');
        });

        test('uses baseUrl for relative links', () => {
            const md = new Markdown({ styled: false, baseUrl: 'https://example.com' });
            const html = md.toHtml('[link](/path)');
            expect(html).toContain('https://example.com/path');
        });
    });

    describe('static render', () => {
        test('renders markdown to HTML', () => {
            const html = Markdown.render('**bold** and *italic*', { styled: false });
            expect(html).toContain('<strong>bold</strong>');
            expect(html).toContain('<em>italic</em>');
        });
    });
});

describe('markdown function', () => {
    test('converts markdown with data interpolation', () => {
        const html = markdown('Hello, **{{name}}**!', { name: 'World' });
        expect(html).toContain('Hello,');
        expect(html).toContain('<strong>World</strong>');
    });

    test('handles nested data', () => {
        const html = markdown('User: {{user.name}}', { user: { name: 'John' } });
        expect(html).toContain('John');
    });

    test('works without data', () => {
        const html = markdown('# Simple heading');
        expect(html).toContain('<h1>Simple heading</h1>');
    });
});

describe('MailEventEmitter', () => {
    let emitter: MailEventEmitter;

    beforeEach(() => {
        emitter = new MailEventEmitter();
    });

    describe('onSending', () => {
        test('registers listener and returns unsubscribe function', () => {
            const listener = () => {};
            const unsubscribe = emitter.onSending(listener);
            expect(typeof unsubscribe).toBe('function');
        });

        test('unsubscribe removes listener', () => {
            let callCount = 0;
            const listener = () => { callCount++; };
            const unsubscribe = emitter.onSending(listener);

            const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
            emitter.emitSending({ mailable, message: { to: 'to@ex.com', subject: 'T' }, cancelled: false, cancel() { this.cancelled = true; } });
            expect(callCount).toBe(1);

            unsubscribe();
            emitter.emitSending({ mailable, message: { to: 'to@ex.com', subject: 'T' }, cancelled: false, cancel() { this.cancelled = true; } });
            expect(callCount).toBe(1);
        });
    });

    describe('onSent', () => {
        test('registers listener and returns unsubscribe function', () => {
            const listener = () => {};
            const unsubscribe = emitter.onSent(listener);
            expect(typeof unsubscribe).toBe('function');
        });
    });

    describe('emitSending', () => {
        test('calls all registered listeners', () => {
            let called1 = false;
            let called2 = false;
            emitter.onSending(() => { called1 = true; });
            emitter.onSending(() => { called2 = true; });

            const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
            emitter.emitSending({ mailable, message: { to: 'to@ex.com', subject: 'T' }, cancelled: false, cancel() { this.cancelled = true; } });

            expect(called1).toBe(true);
            expect(called2).toBe(true);
        });

        test('returns true when no listeners cancel', () => {
            emitter.onSending(() => {});
            const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
            const result = emitter.emitSending({ mailable, message: { to: 'to@ex.com', subject: 'T' }, cancelled: false, cancel() { this.cancelled = true; } });
            expect(result).toBe(true);
        });

        test('returns false when listener returns false', () => {
            emitter.onSending(() => false);
            const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
            const result = emitter.emitSending({ mailable, message: { to: 'to@ex.com', subject: 'T' }, cancelled: false, cancel() { this.cancelled = true; } });
            expect(result).toBe(false);
        });

        test('returns false when listener calls cancel()', () => {
            emitter.onSending((event) => { event.cancel(); });
            const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
            const result = emitter.emitSending({ mailable, message: { to: 'to@ex.com', subject: 'T' }, cancelled: false, cancel() { this.cancelled = true; } });
            expect(result).toBe(false);
        });
    });

    describe('emitSent', () => {
        test('calls all registered listeners', () => {
            let called = false;
            emitter.onSent(() => { called = true; });

            const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
            emitter.emitSent({ 
                mailable, 
                message: { to: 'to@ex.com', subject: 'T' }, 
                result: { success: true, messageId: 'test-id' } 
            });

            expect(called).toBe(true);
        });

        test('catches and logs listener errors', () => {
            const originalError = console.error;
            let errorLogged = false;
            console.error = () => { errorLogged = true; };

            try {
                emitter.onSent(() => { throw new Error('Test error'); });

                const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
                // Should not throw
                emitter.emitSent({ 
                    mailable, 
                    message: { to: 'to@ex.com', subject: 'T' }, 
                    result: { success: true, messageId: 'test-id' } 
                });

                expect(errorLogged).toBe(true);
            } finally {
                console.error = originalError;
            }
        });
    });

    describe('removeAllListeners', () => {
        test('removes all listeners', () => {
            let sendingCalled = false;
            let sentCalled = false;
            emitter.onSending(() => { sendingCalled = true; });
            emitter.onSent(() => { sentCalled = true; });

            emitter.removeAllListeners();

            const mailable = new TestMailable('to@ex.com', 'T', '<p>Hi</p>');
            emitter.emitSending({ mailable, message: { to: 'to@ex.com', subject: 'T' }, cancelled: false, cancel() { this.cancelled = true; } });
            emitter.emitSent({ mailable, message: { to: 'to@ex.com', subject: 'T' }, result: { success: true } });

            expect(sendingCalled).toBe(false);
            expect(sentCalled).toBe(false);
        });
    });
});

describe('Integration: PendingMail with Events', () => {
    test('emits sending event before sending', async () => {
        let sendingEventReceived = false;
        const driver = {
            async send(): Promise<MailResult> {
                return { success: true, messageId: 'test' };
            }
        };

        const emitter = {
            emitSending: () => {
                sendingEventReceived = true;
                return true;
            },
            emitSent: () => {},
        };

        const pending = new PendingMail(driver as any, emitter);
        await pending.send(new TestMailable('to@ex.com', 'Test', '<p>Hi</p>'));

        expect(sendingEventReceived).toBe(true);
    });

    test('emits sent event after successful send', async () => {
        let sentEventReceived = false;
        const driver = {
            async send(): Promise<MailResult> {
                return { success: true, messageId: 'test' };
            }
        };

        const emitter = {
            emitSending: () => true,
            emitSent: () => { sentEventReceived = true; },
        };

        const pending = new PendingMail(driver as any, emitter);
        await pending.send(new TestMailable('to@ex.com', 'Test', '<p>Hi</p>'));

        expect(sentEventReceived).toBe(true);
    });

    test('cancels send when event listener cancels', async () => {
        let driverCalled = false;
        const driver = {
            async send(): Promise<MailResult> {
                driverCalled = true;
                return { success: true, messageId: 'test' };
            }
        };

        const emitter = {
            emitSending: () => false, // Cancel the send
            emitSent: () => {},
        };

        const pending = new PendingMail(driver as any, emitter);
        const result = await pending.send(new TestMailable('to@ex.com', 'Test', '<p>Hi</p>'));

        expect(driverCalled).toBe(false);
        expect(result.success).toBe(false);
        expect(result.error).toContain('cancelled');
    });
});
