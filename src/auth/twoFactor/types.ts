export interface TwoFactorConfig {
    issuer: string;
    digits?: number;
    period?: number;
    algorithm?: string;
}

export interface VerifyResult {
    valid: boolean;
}
