import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { LogDriver } from '../src/mail/drivers';

describe('LogDriver Mail', () => {
    let driver: LogDriver;
    let logs: string[] = [];
    const originalLog = console.log;

    beforeEach(() => {
        driver = new LogDriver('test@example.com');
        logs = [];
        // Capture console.log output
        console.log = (...args: any[]) => {
            logs.push(args.map(String).join(' '));
        };
    });

    // Restore console.log after tests
    afterEach(() => {
        console.log = originalLog;
    });

    test('send logs email details', async () => {
        await driver.send({
            to: 'recipient@example.com',
            subject: 'Test Subject',
            html: '<h1>Hello</h1>',
            text: 'Hello',
        });

        const logOutput = logs.join('\n');
        expect(logOutput).toContain('[MAIL]');
        expect(logOutput).toContain('recipient@example.com');
        expect(logOutput).toContain('Test Subject');
    });

    test('send uses default from address', async () => {
        await driver.send({
            to: 'user@test.com',
            subject: 'From Default',
            text: 'Body',
        });

        const logOutput = logs.join('\n');
        expect(logOutput).toContain('test@example.com');
    });

    test('send uses custom from address when provided', async () => {
        await driver.send({
            to: 'user@test.com',
            subject: 'From Custom',
            text: 'Body',
            from: 'custom@sender.com',
        });

        const logOutput = logs.join('\n');
        expect(logOutput).toContain('custom@sender.com');
    });
});

