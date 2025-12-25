/**
 * Apple Sign In OAuth Provider
 * 
 * Note: Apple requires a JWT client secret generated from your private key.
 * You need to provide this via the config or generate it at runtime.
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser, ProviderConfig } from '../types';

export interface AppleProviderConfig extends ProviderConfig {
    teamId: string;
    keyId: string;
    privateKey: string; // The contents of the .p8 file
}

export class AppleProvider extends AbstractProvider {
    private appleConfig: AppleProviderConfig;

    constructor(config: AppleProviderConfig) {
        super(config);
        this.appleConfig = config;
    }

    protected get authUrl(): string {
        return 'https://appleid.apple.com/auth/authorize';
    }

    protected get tokenUrl(): string {
        return 'https://appleid.apple.com/auth/token';
    }

    protected get userInfoUrl(): string {
        // Apple doesn't have a user info endpoint; user data comes from the ID token
        return '';
    }

    protected get defaultScopes(): string[] {
        return ['name', 'email'];
    }

    redirect(): string {
        const params = new URLSearchParams({
            client_id: this.config.clientId,
            redirect_uri: this.config.redirectUrl,
            response_type: 'code id_token',
            response_mode: 'form_post',
            scope: this.getScopes().join(this.scopeSeparator),
            ...this._parameters,
        });

        if (!this._stateless) {
            params.set('state', this.generateState());
        }

        return `${this.authUrl}?${params.toString()}`;
    }

    /**
     * Generate a JWT client secret for Apple Sign In.
     * This requires the jose library or similar for JWT signing.
     */
    private async generateClientSecret(): Promise<string> {
        // Dynamic import to avoid requiring jose if not using Apple
        const { SignJWT, importPKCS8 } = await import('jose');

        const privateKey = await importPKCS8(this.appleConfig.privateKey, 'ES256');

        const now = Math.floor(Date.now() / 1000);
        const jwt = await new SignJWT({})
            .setProtectedHeader({ alg: 'ES256', kid: this.appleConfig.keyId })
            .setIssuer(this.appleConfig.teamId)
            .setIssuedAt(now)
            .setExpirationTime(now + 86400 * 180) // 180 days
            .setAudience('https://appleid.apple.com')
            .setSubject(this.config.clientId)
            .sign(privateKey);

        return jwt;
    }

    protected async getAccessToken(code: string): Promise<{ accessToken: string; refreshToken: string | null; expiresIn: number | null; idToken?: string }> {
        const clientSecret = await this.generateClientSecret();

        const response = await fetch(this.tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                client_id: this.config.clientId,
                client_secret: clientSecret,
                code,
                grant_type: 'authorization_code',
                redirect_uri: this.config.redirectUrl,
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to get access token: ${error}`);
        }

        const data = await response.json() as Record<string, unknown>;

        return {
            accessToken: data.access_token as string,
            refreshToken: (data.refresh_token as string) || null,
            expiresIn: (data.expires_in as number) || null,
            idToken: data.id_token as string,
        };
    }

    /**
     * Decode the ID token to get user information.
     * Note: In production, you should verify the JWT signature.
     */
    private decodeIdToken(idToken: string): Record<string, unknown> {
        const parts = idToken.split('.');
        if (parts.length !== 3) {
            throw new Error('Invalid ID token');
        }

        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        return payload;
    }

    async user(code: string): Promise<SocialiteUser> {
        const { accessToken, refreshToken, expiresIn, idToken } = await this.getAccessToken(code);

        if (!idToken) {
            throw new Error('No ID token received from Apple');
        }

        const userData = this.decodeIdToken(idToken);
        return this.mapUserToObject(userData, accessToken, refreshToken, expiresIn);
    }

    async userFromToken(_token: string): Promise<SocialiteUser> {
        throw new Error('Apple Sign In does not support userFromToken. Use user(code) instead.');
    }

    protected async getUserByToken(_token: string): Promise<Record<string, unknown>> {
        throw new Error('Apple does not provide a user info endpoint.');
    }

    protected mapUserToObject(
        user: Record<string, unknown>,
        token: string,
        refreshToken: string | null,
        expiresIn: number | null
    ): SocialiteUser {
        return {
            id: user.sub as string,
            nickname: null,
            name: (user.name as string) || null,
            email: (user.email as string) || null,
            avatar: null, // Apple doesn't provide avatar
            token,
            refreshToken,
            expiresIn,
            raw: user,
        };
    }
}
