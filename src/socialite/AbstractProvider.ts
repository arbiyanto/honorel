/**
 * Abstract OAuth 2.0 Provider
 * Base class for all OAuth 2.0 providers
 */

import type { SocialiteUser, ProviderConfig, SocialiteProvider } from './types';

export abstract class AbstractProvider implements SocialiteProvider {
    protected config: ProviderConfig;
    protected _scopes: string[] = [];
    protected _stateless: boolean = false;
    protected _parameters: Record<string, string> = {};

    constructor(config: ProviderConfig) {
        this.config = config;
    }

    /**
     * The authorization URL for the provider.
     */
    protected abstract get authUrl(): string;

    /**
     * The token URL for the provider.
     */
    protected abstract get tokenUrl(): string;

    /**
     * The user info URL for the provider.
     */
    protected abstract get userInfoUrl(): string;

    /**
     * The default scopes for the provider.
     */
    protected abstract get defaultScopes(): string[];

    /**
     * The scope separator for the provider (usually ' ' or ',').
     */
    protected get scopeSeparator(): string {
        return ' ';
    }

    /**
     * Map the raw user data to a SocialiteUser object.
     */
    protected abstract mapUserToObject(user: Record<string, unknown>, token: string, refreshToken: string | null, expiresIn: number | null): SocialiteUser;

    /**
     * Generate a random state string for CSRF protection.
     */
    protected generateState(): string {
        return crypto.randomUUID();
    }

    /**
     * Get the scopes to use for the authorization request.
     */
    protected getScopes(): string[] {
        return this._scopes.length > 0 ? this._scopes : this.defaultScopes;
    }

    /**
     * Build the authorization URL.
     */
    redirect(): string {
        const params = new URLSearchParams({
            client_id: this.config.clientId,
            redirect_uri: this.config.redirectUrl,
            response_type: 'code',
            scope: this.getScopes().join(this.scopeSeparator),
            ...this._parameters,
        });

        if (!this._stateless) {
            params.set('state', this.generateState());
        }

        return `${this.authUrl}?${params.toString()}`;
    }

    /**
     * Exchange the authorization code for an access token.
     */
    protected async getAccessToken(code: string): Promise<{ accessToken: string; refreshToken: string | null; expiresIn: number | null }> {
        const requestBody = new URLSearchParams({
            client_id: this.config.clientId,
            client_secret: this.config.clientSecret,
            redirect_uri: this.config.redirectUrl,
            code,
            grant_type: 'authorization_code',
        });

        const response = await fetch(this.tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Accept': 'application/json',
            },
            body: requestBody,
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
        };
    }

    /**
     * Get the user data from the provider using the access token.
     */
    protected async getUserByToken(token: string): Promise<Record<string, unknown>> {
        const response = await fetch(this.userInfoUrl, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/json',
            },
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to get user info: ${error}`);
        }

        return response.json() as Promise<Record<string, unknown>>;
    }

    /**
     * Get the user from the callback code.
     */
    async user(code: string): Promise<SocialiteUser> {
        const { accessToken, refreshToken, expiresIn } = await this.getAccessToken(code);
        const userData = await this.getUserByToken(accessToken);
        return this.mapUserToObject(userData, accessToken, refreshToken, expiresIn);
    }

    /**
     * Get the user from an existing access token.
     */
    async userFromToken(token: string): Promise<SocialiteUser> {
        const userData = await this.getUserByToken(token);
        return this.mapUserToObject(userData, token, null, null);
    }

    /**
     * Set the scopes for the authorization request.
     */
    scopes(scopes: string[]): this {
        this._scopes = scopes;
        return this;
    }

    /**
     * Enable stateless mode.
     */
    stateless(): this {
        this._stateless = true;
        return this;
    }

    /**
     * Add additional parameters to the authorization request.
     */
    with(params: Record<string, string>): this {
        this._parameters = { ...this._parameters, ...params };
        return this;
    }
}
