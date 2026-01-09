/**
 * Envelope - Email headers configuration
 * Defines subject, recipients, and metadata for a mail message
 */

import { Address, AddressInput, AddressListInput, normalizeAddresses } from './Address';

export interface EnvelopeOptions {
    /** Sender address */
    from?: AddressInput;
    /** Primary recipients */
    to?: AddressListInput;
    /** Carbon copy recipients */
    cc?: AddressListInput;
    /** Blind carbon copy recipients */
    bcc?: AddressListInput;
    /** Reply-to address */
    replyTo?: AddressInput;
    /** Email subject line */
    subject: string;
    /** Tags for categorization (supported by some providers) */
    tags?: string[];
    /** Custom metadata (supported by some providers) */
    metadata?: Record<string, string | number>;
}

export class Envelope {
    public readonly from?: Address;
    public readonly to: Address[];
    public readonly cc: Address[];
    public readonly bcc: Address[];
    public readonly replyTo?: Address;
    public readonly subject: string;
    public readonly tags: string[];
    public readonly metadata: Record<string, string | number>;

    constructor(options: EnvelopeOptions) {
        this.from = options.from ? Address.from(options.from) : undefined;
        this.to = normalizeAddresses(options.to);
        this.cc = normalizeAddresses(options.cc);
        this.bcc = normalizeAddresses(options.bcc);
        this.replyTo = options.replyTo ? Address.from(options.replyTo) : undefined;
        this.subject = options.subject;
        this.tags = options.tags || [];
        this.metadata = options.metadata || {};
    }

    /**
     * Check if envelope has any recipients
     */
    hasRecipients(): boolean {
        return this.to.length > 0 || this.cc.length > 0 || this.bcc.length > 0;
    }

    /**
     * Get all recipient emails (to + cc + bcc)
     */
    getAllRecipients(): Address[] {
        return [...this.to, ...this.cc, ...this.bcc];
    }

    /**
     * Create a new envelope with additional recipients
     */
    withTo(to: AddressListInput): Envelope {
        return new Envelope({
            from: this.from,
            to: [...this.to, ...normalizeAddresses(to)],
            cc: this.cc,
            bcc: this.bcc,
            replyTo: this.replyTo,
            subject: this.subject,
            tags: this.tags,
            metadata: this.metadata,
        });
    }

    /**
     * Create a new envelope with additional CC
     */
    withCc(cc: AddressListInput): Envelope {
        return new Envelope({
            from: this.from,
            to: this.to,
            cc: [...this.cc, ...normalizeAddresses(cc)],
            bcc: this.bcc,
            replyTo: this.replyTo,
            subject: this.subject,
            tags: this.tags,
            metadata: this.metadata,
        });
    }

    /**
     * Create a new envelope with additional BCC
     */
    withBcc(bcc: AddressListInput): Envelope {
        return new Envelope({
            from: this.from,
            to: this.to,
            cc: this.cc,
            bcc: [...this.bcc, ...normalizeAddresses(bcc)],
            replyTo: this.replyTo,
            subject: this.subject,
            tags: this.tags,
            metadata: this.metadata,
        });
    }

    /**
     * Create a new envelope with a different sender
     */
    withFrom(from: AddressInput): Envelope {
        return new Envelope({
            from,
            to: this.to,
            cc: this.cc,
            bcc: this.bcc,
            replyTo: this.replyTo,
            subject: this.subject,
            tags: this.tags,
            metadata: this.metadata,
        });
    }
}
