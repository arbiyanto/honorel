import {
    generateSecret as otplibGenerateSecret,
    generateURI as otplibGenerateURI,
    verifySync as otplibVerifySync,
} from 'otplib';
import type { TwoFactorConfig, VerifyResult } from './types';

export class TwoFactorService {
    private issuer: string;

    constructor(config: TwoFactorConfig) {
        this.issuer = config.issuer;
    }

    generateSecret(): string {
        return otplibGenerateSecret();
    }

    buildURI(secret: string, userEmail: string): string {
        return otplibGenerateURI({
            issuer: this.issuer,
            label: userEmail,
            secret,
        });
    }

    verifyCode(secret: string, code: string): boolean {
        return otplibVerifySync({ secret, token: code }).valid;
    }
}

let instance: TwoFactorService | null = null;

export function configureTwoFactor(config: TwoFactorConfig): TwoFactorService {
    instance = new TwoFactorService(config);
    return instance;
}

export function twoFactor(): TwoFactorService {
    if (!instance) throw new Error('TwoFactor not configured. Call configureTwoFactor() first.');
    return instance;
}
