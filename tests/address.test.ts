import { describe, test, expect } from 'bun:test';
import { Address } from '../src/mail/mailables/Address';

describe('Address RFC 5322 Formatting', () => {
    describe('toString() with simple names (no quotes needed)', () => {
        test('simple name without special characters', () => {
            const addr = new Address('john@example.com', 'John Doe');
            expect(addr.toString()).toBe('John Doe <john@example.com>');
        });

        test('single word name', () => {
            const addr = new Address('jane@example.com', 'Jane');
            expect(addr.toString()).toBe('Jane <jane@example.com>');
        });

        test('name with single spaces between words', () => {
            const addr = new Address('user@test.com', 'First Middle Last');
            expect(addr.toString()).toBe('First Middle Last <user@test.com>');
        });

        test('email without name', () => {
            const addr = new Address('bare@example.com');
            expect(addr.toString()).toBe('bare@example.com');
        });
    });

    describe('toString() with special characters (quotes required)', () => {
        test('name with comma requires quotes', () => {
            const addr = new Address('user@test.com', 'Doe, John');
            expect(addr.toString()).toBe('"Doe, John" <user@test.com>');
        });

        test('name with period requires quotes', () => {
            const addr = new Address('user@test.com', 'Dr. John');
            expect(addr.toString()).toBe('"Dr. John" <user@test.com>');
        });

        test('name with parentheses requires quotes', () => {
            const addr = new Address('user@test.com', 'John (Johnny)');
            expect(addr.toString()).toBe('"John (Johnny)" <user@test.com>');
        });

        test('name with angle brackets requires quotes', () => {
            const addr = new Address('user@test.com', 'John <Boss>');
            expect(addr.toString()).toBe('"John <Boss>" <user@test.com>');
        });

        test('name with square brackets requires quotes', () => {
            const addr = new Address('user@test.com', 'John [Team]');
            expect(addr.toString()).toBe('"John [Team]" <user@test.com>');
        });

        test('name with colon requires quotes', () => {
            const addr = new Address('user@test.com', 'Note: John');
            expect(addr.toString()).toBe('"Note: John" <user@test.com>');
        });

        test('name with semicolon requires quotes', () => {
            const addr = new Address('user@test.com', 'John; Manager');
            expect(addr.toString()).toBe('"John; Manager" <user@test.com>');
        });

        test('name with at symbol requires quotes', () => {
            const addr = new Address('user@test.com', 'John@Work');
            expect(addr.toString()).toBe('"John@Work" <user@test.com>');
        });

        test('name with backslash requires quotes', () => {
            const addr = new Address('user@test.com', 'John\\Doe');
            expect(addr.toString()).toBe('"John\\\\Doe" <user@test.com>');
        });

        test('name with leading space requires quotes', () => {
            const addr = new Address('user@test.com', ' John');
            expect(addr.toString()).toBe('" John" <user@test.com>');
        });

        test('name with trailing space requires quotes', () => {
            const addr = new Address('user@test.com', 'John ');
            expect(addr.toString()).toBe('"John " <user@test.com>');
        });

        test('name with multiple consecutive spaces requires quotes', () => {
            const addr = new Address('user@test.com', 'John  Doe');
            expect(addr.toString()).toBe('"John  Doe" <user@test.com>');
        });
    });

    describe('toString() with quotes in name (escape required)', () => {
        test('name with single quote requires escaping', () => {
            const addr = new Address('user@test.com', 'John "The Boss" Doe');
            expect(addr.toString()).toBe('"John \\"The Boss\\" Doe" <user@test.com>');
        });

        test('name with multiple quotes requires escaping', () => {
            const addr = new Address('user@test.com', '"John" "Doe"');
            expect(addr.toString()).toBe('"\\"John\\" \\"Doe\\"" <user@test.com>');
        });

        test('name with quote at start', () => {
            const addr = new Address('user@test.com', '"John');
            expect(addr.toString()).toBe('"\\"John" <user@test.com>');
        });

        test('name with quote at end', () => {
            const addr = new Address('user@test.com', 'John"');
            expect(addr.toString()).toBe('"John\\"" <user@test.com>');
        });
    });

    describe('toString() with backslashes in name (escape required)', () => {
        test('single backslash is escaped', () => {
            const addr = new Address('user@test.com', 'C:\\Users\\John');
            expect(addr.toString()).toBe('"C:\\\\Users\\\\John" <user@test.com>');
        });

        test('backslash at end of name', () => {
            const addr = new Address('user@test.com', 'John\\');
            expect(addr.toString()).toBe('"John\\\\" <user@test.com>');
        });

        test('multiple consecutive backslashes', () => {
            const addr = new Address('user@test.com', 'John\\\\Doe');
            expect(addr.toString()).toBe('"John\\\\\\\\Doe" <user@test.com>');
        });
    });

    describe('toString() with combined special cases', () => {
        test('name with both backslash and quote', () => {
            const addr = new Address('user@test.com', 'John\\"Boss"');
            expect(addr.toString()).toBe('"John\\\\\\"Boss\\"" <user@test.com>');
        });

        test('name with backslash, quote, and comma', () => {
            const addr = new Address('user@test.com', 'Doe, John "J\\" Boss');
            expect(addr.toString()).toBe('"Doe, John \\"J\\\\\\" Boss" <user@test.com>');
        });

        test('complex name with multiple special characters', () => {
            const addr = new Address('user@test.com', 'Dr. John (CEO) <Boss> [Team]: Manager; john@work');
            expect(addr.toString()).toBe('"Dr. John (CEO) <Boss> [Team]: Manager; john@work" <user@test.com>');
        });
    });

    describe('Address.from() parsing', () => {
        test('parses address from string', () => {
            const addr = Address.from('user@test.com');
            expect(addr.email).toBe('user@test.com');
            expect(addr.name).toBeUndefined();
        });

        test('parses address with name from string', () => {
            const addr = Address.from('John Doe <john@test.com>');
            expect(addr.email).toBe('john@test.com');
            expect(addr.name).toBe('John Doe');
        });

        test('returns existing Address instance', () => {
            const original = new Address('test@test.com', 'Test');
            const result = Address.from(original);
            expect(result).toBe(original);
        });

        test('creates from object', () => {
            const addr = Address.from({ email: 'test@test.com', name: 'Test User' });
            expect(addr.email).toBe('test@test.com');
            expect(addr.name).toBe('Test User');
        });
    });

    describe('toEmail() method', () => {
        test('returns just email address', () => {
            const addr = new Address('user@test.com', 'John Doe');
            expect(addr.toEmail()).toBe('user@test.com');
        });
    });

    describe('equals() method', () => {
        test('returns true for same email (case insensitive)', () => {
            const addr1 = new Address('User@Test.com', 'John');
            const addr2 = new Address('user@test.com', 'Jane');
            expect(addr1.equals(addr2)).toBe(true);
        });

        test('returns false for different emails', () => {
            const addr1 = new Address('user1@test.com');
            const addr2 = new Address('user2@test.com');
            expect(addr1.equals(addr2)).toBe(false);
        });
    });
});
