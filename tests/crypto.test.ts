import { describe, test, expect } from 'bun:test';
import { hashPassword, verifyPassword, generateToken, hashToken } from '../src/support/crypto';

describe('Crypto Utilities', () => {
    describe('Password Hashing', () => {
        test('hashPassword returns different hash each time', async () => {
            const hash1 = await hashPassword('password123');
            const hash2 = await hashPassword('password123');

            expect(hash1).not.toBe(hash2); // Different salts
        });

        test('verifyPassword returns true for correct password', async () => {
            const hash = await hashPassword('correct-password');
            const isValid = await verifyPassword('correct-password', hash);

            expect(isValid).toBe(true);
        });

        test('verifyPassword returns false for incorrect password', async () => {
            const hash = await hashPassword('correct-password');
            const isValid = await verifyPassword('wrong-password', hash);

            expect(isValid).toBe(false);
        });
    });

    describe('Token Generation', () => {
        test('generateToken returns unique tokens', async () => {
            const token1 = await generateToken();
            const token2 = await generateToken();

            expect(token1).not.toBe(token2);
        });

        test('generateToken returns base64 encoded string', async () => {
            const token = await generateToken();

            // Check it's a valid base64 string
            expect(() => atob(token)).not.toThrow();
            expect(token.length).toBeGreaterThan(0);
        });
    });

    describe('Token Hashing', () => {
        test('hashToken returns consistent hash for same input', async () => {
            const hash1 = await hashToken('my-token');
            const hash2 = await hashToken('my-token');

            expect(hash1).toBe(hash2); // Deterministic
        });

        test('hashToken returns different hash for different input', async () => {
            const hash1 = await hashToken('token1');
            const hash2 = await hashToken('token2');

            expect(hash1).not.toBe(hash2);
        });
    });
});
