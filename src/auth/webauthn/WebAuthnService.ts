import {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type { WebAuthnConfig } from './types';

export class WebAuthnService {
    private config: WebAuthnConfig;

    constructor(config: WebAuthnConfig) {
        this.config = config;
    }

    async generateRegistrationOptions(params: {
        userID: string;
        userName: string;
        userDisplayName?: string;
        excludeCredentials?: Array<{ id: string; transports?: string[] }>;
    }) {
        return generateRegistrationOptions({
            rpName: this.config.rpName,
            rpID: this.config.rpID,
            userID: new TextEncoder().encode(params.userID),
            userName: params.userName,
            userDisplayName: params.userDisplayName,
            excludeCredentials: params.excludeCredentials,
            attestationType: 'none',
        });
    }

    async verifyRegistrationResponse(params: {
        response: any;
        expectedChallenge: string;
    }) {
        return verifyRegistrationResponse({
            response: params.response,
            expectedChallenge: params.expectedChallenge,
            expectedOrigin: this.config.expectedOrigins,
            expectedRPID: this.config.rpID,
            requireUserVerification: false,
        });
    }

    async generateAuthenticationOptions(params?: {
        allowCredentials?: Array<{ id: string; transports?: string[] }>;
        // Passwordless primary login must request 'required' so the authenticator
        // asserts flags.uv (biometric/PIN). The 2FA flow leaves this at the
        // default 'preferred' to preserve existing behavior.
        userVerification?: 'preferred' | 'required' | 'discouraged';
    }) {
        return generateAuthenticationOptions({
            rpID: this.config.rpID,
            allowCredentials: params?.allowCredentials,
            userVerification: params?.userVerification ?? 'preferred',
        });
    }

    async verifyAuthenticationResponse(params: {
        response: any;
        expectedChallenge: string;
        credential: {
            id: string;
            publicKey: Uint8Array;
            counter: number;
            transports?: string[];
        };
        // Passwordless primary login MUST require user verification (biometric/PIN),
        // since there is no password gate. The 2FA flow leaves this at its default
        // (false) to preserve existing behavior.
        requireUserVerification?: boolean;
    }) {
        return verifyAuthenticationResponse({
            response: params.response,
            expectedChallenge: params.expectedChallenge,
            expectedOrigin: this.config.expectedOrigins,
            expectedRPID: this.config.rpID,
            credential: params.credential,
            requireUserVerification: params.requireUserVerification ?? false,
        });
    }
}

let instance: WebAuthnService | null = null;

export function configureWebAuthn(config: WebAuthnConfig): WebAuthnService {
    instance = new WebAuthnService(config);
    return instance;
}

export function webAuthn(): WebAuthnService {
    if (!instance) throw new Error('WebAuthn not configured. Call configureWebAuthn() first.');
    return instance;
}
