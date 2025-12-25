/**
 * Crypto utilities for authentication
 * Uses Bun's built-in crypto for optimal performance
 */

/**
 * Hash a password using Argon2id (Bun built-in)
 */
export async function hashPassword(password: string): Promise<string> {
    return Bun.password.hash(password, {
        algorithm: 'argon2id',
        memoryCost: 65536, // 64 MB
        timeCost: 3,
    });
}

/**
 * Verify a password against a hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
    return Bun.password.verify(password, hash);
}

/**
 * Generate a secure random token
 */
export function generateToken(length: number = 32): string {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * Hash a token for secure storage (SHA-256)
 */
export async function hashToken(token: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(token);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate a UUID
 */
export function uuid(): string {
    return crypto.randomUUID();
}
