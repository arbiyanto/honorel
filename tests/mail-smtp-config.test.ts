import { describe, test, expect, beforeEach, afterEach, mock } from 'bun:test';
import { SmtpDriver } from '../src/mail/drivers/smtp';

/**
 * Unit tests for SMTP TLS/STARTTLS configuration
 * 
 * Verifies that MAIL_ENCRYPTION env var is correctly mapped to nodemailer's
 * `secure` option, matching Laravel's behavior:
 *   - tls    → STARTTLS (secure: false) — AWS SES SMTP :587, Gmail :587, Mailtrap :2525
 *   - ssl    → Implicit TLS (secure: true) — Legacy :465
 *   - (none) → Auto-detect based on port
 * 
 * All tests use mocks — no real SMTP connections or AWS keys needed.
 */

// Capture the config passed to nodemailer.createTransport
let capturedTransportConfig: any = null;
const mockSendMail = mock(() => Promise.resolve({ messageId: 'mock-id' }));

mock.module('nodemailer', () => ({
    default: {
        createTransport: (config: any) => {
            capturedTransportConfig = config;
            return { sendMail: mockSendMail };
        },
    },
}));

// Helper: simulate configureMailFromEnv logic (extracted for unit testing)
function resolveSmtpSecure(encryption: string | undefined, port: number): boolean {
    const enc = encryption?.toLowerCase();
    return enc === 'ssl' || (enc !== 'tls' && port === 465);
}

describe('SMTP TLS Configuration', () => {
    beforeEach(() => {
        capturedTransportConfig = null;
        mockSendMail.mockClear();
    });

    // ─── configureMailFromEnv logic tests ─────────────────

    describe('resolveSmtpSecure (MAIL_ENCRYPTION → secure boolean)', () => {
        test('MAIL_ENCRYPTION=tls on port 587 → secure: false (STARTTLS)', () => {
            expect(resolveSmtpSecure('tls', 587)).toBe(false);
        });

        test('MAIL_ENCRYPTION=tls on port 2525 → secure: false (STARTTLS)', () => {
            expect(resolveSmtpSecure('tls', 2525)).toBe(false);
        });

        test('MAIL_ENCRYPTION=tls on port 465 → secure: false (STARTTLS overrides port)', () => {
            // Explicit tls should mean STARTTLS regardless of port
            expect(resolveSmtpSecure('tls', 465)).toBe(false);
        });

        test('MAIL_ENCRYPTION=ssl on port 465 → secure: true (implicit TLS)', () => {
            expect(resolveSmtpSecure('ssl', 465)).toBe(true);
        });

        test('MAIL_ENCRYPTION=ssl on port 587 → secure: true (explicit ssl)', () => {
            expect(resolveSmtpSecure('ssl', 587)).toBe(true);
        });

        test('MAIL_ENCRYPTION not set, port 465 → secure: true (auto-detect)', () => {
            expect(resolveSmtpSecure(undefined, 465)).toBe(true);
        });

        test('MAIL_ENCRYPTION not set, port 587 → secure: false (auto-detect)', () => {
            expect(resolveSmtpSecure(undefined, 587)).toBe(false);
        });

        test('MAIL_ENCRYPTION not set, port 2525 → secure: false (auto-detect)', () => {
            expect(resolveSmtpSecure(undefined, 2525)).toBe(false);
        });

        test('MAIL_ENCRYPTION=TLS (uppercase) on port 587 → secure: false', () => {
            expect(resolveSmtpSecure('TLS', 587)).toBe(false);
        });

        test('MAIL_ENCRYPTION=SSL (uppercase) on port 465 → secure: true', () => {
            expect(resolveSmtpSecure('SSL', 465)).toBe(true);
        });
    });

    // ─── Real-world scenario tests ───────────────────────

    describe('AWS SES SMTP (email-smtp.*.amazonaws.com:587)', () => {
        test('creates driver with secure: false for STARTTLS', () => {
            const secure = resolveSmtpSecure('tls', 587);
            const driver = new SmtpDriver({
                host: 'email-smtp.ap-southeast-1.amazonaws.com',
                port: 587,
                secure: secure,
                auth: { user: 'MOCK_ACCESS_KEY', pass: 'MOCK_SECRET_KEY' },
                from: 'noreply@numeriya.com',
            });

            expect(capturedTransportConfig).toMatchObject({
                host: 'email-smtp.ap-southeast-1.amazonaws.com',
                port: 587,
                secure: false,  // STARTTLS, NOT implicit TLS
                auth: { user: 'MOCK_ACCESS_KEY', pass: 'MOCK_SECRET_KEY' },
            });
        });

        test('sends email successfully via mock', async () => {
            const driver = new SmtpDriver({
                host: 'email-smtp.ap-southeast-1.amazonaws.com',
                port: 587,
                secure: false,
                auth: { user: 'MOCK_KEY', pass: 'MOCK_SECRET' },
                from: 'noreply@numeriya.com',
            });

            const result = await driver.send({
                to: 'user@example.com',
                subject: 'Test from AWS SES SMTP',
                html: '<p>Hello</p>',
            });

            expect(result.success).toBe(true);
            expect(mockSendMail).toHaveBeenCalledTimes(1);
            expect(mockSendMail.mock.calls[0][0]).toMatchObject({
                to: 'user@example.com',
                subject: 'Test from AWS SES SMTP',
                from: 'noreply@numeriya.com',
            });
        });
    });

    describe('Mailtrap (sandbox.smtp.mailtrap.io:2525)', () => {
        test('creates driver with secure: false for STARTTLS', () => {
            const secure = resolveSmtpSecure('tls', 2525);
            new SmtpDriver({
                host: 'sandbox.smtp.mailtrap.io',
                port: 2525,
                secure: secure,
                auth: { user: 'mock_user', pass: 'mock_pass' },
            });

            expect(capturedTransportConfig).toMatchObject({
                host: 'sandbox.smtp.mailtrap.io',
                port: 2525,
                secure: false,
            });
        });
    });

    describe('Legacy SMTP (port 465, implicit TLS)', () => {
        test('creates driver with secure: true', () => {
            const secure = resolveSmtpSecure('ssl', 465);
            new SmtpDriver({
                host: 'smtp.legacy-provider.com',
                port: 465,
                secure: secure,
            });

            expect(capturedTransportConfig).toMatchObject({
                port: 465,
                secure: true,
            });
        });
    });

    // ─── SmtpDriver TLS pass-through ─────────────────────

    describe('SmtpDriver TLS options pass-through', () => {
        test('passes tls config to nodemailer', () => {
            new SmtpDriver({
                host: 'localhost',
                port: 587,
                secure: false,
                tls: { rejectUnauthorized: false },
            });

            expect(capturedTransportConfig.tls).toEqual({ rejectUnauthorized: false });
        });

        test('tls config is undefined when not provided', () => {
            new SmtpDriver({
                host: 'localhost',
                port: 587,
                secure: false,
            });

            expect(capturedTransportConfig.tls).toBeUndefined();
        });
    });
});
