/**
 * Address - Email address type
 * Represents an email address with optional display name
 */

export class Address {
    constructor(
        public readonly email: string,
        public readonly name?: string
    ) {}

    /**
     * Create an Address from a string or existing Address
     */
    static from(value: string | Address | { email: string; name?: string }): Address {
        if (value instanceof Address) {
            return value;
        }
        if (typeof value === 'string') {
            // Parse "Name <email@example.com>" format
            const match = value.match(/^(.+?)\s*<(.+)>$/);
            if (match) {
                return new Address(match[2].trim(), match[1].trim());
            }
            return new Address(value);
        }
        return new Address(value.email, value.name);
    }

    /**
     * Create multiple Addresses from an array
     */
    static fromArray(values: (string | Address | { email: string; name?: string })[]): Address[] {
        return values.map(v => Address.from(v));
    }

    /**
     * Format as RFC 5322 compliant string
     */
    toString(): string {
        if (this.name) {
            // Escape quotes in name
            const escapedName = this.name.replace(/"/g, '\\"');
            return `"${escapedName}" <${this.email}>`;
        }
        return this.email;
    }

    /**
     * Get just the email part
     */
    toEmail(): string {
        return this.email;
    }

    /**
     * Check equality
     */
    equals(other: Address): boolean {
        return this.email.toLowerCase() === other.email.toLowerCase();
    }
}

/**
 * Type for address input (flexible)
 */
export type AddressInput = string | Address | { email: string; name?: string };
export type AddressListInput = AddressInput | AddressInput[];

/**
 * Normalize address input to array of Address objects
 */
export function normalizeAddresses(input: AddressListInput | undefined): Address[] {
    if (!input) return [];
    if (Array.isArray(input)) {
        return Address.fromArray(input);
    }
    return [Address.from(input)];
}
