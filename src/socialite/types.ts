/**
 * Socialite Types
 */

export interface SocialiteUser {
    id: string;
    nickname: string | null;
    name: string | null;
    email: string | null;
    avatar: string | null;
    token: string;
    refreshToken: string | null;
    expiresIn: number | null;
    raw: Record<string, unknown>;
}

export interface ProviderConfig {
    clientId: string;
    clientSecret: string;
    redirectUrl: string;
}

export interface SocialiteProvider {
    /**
     * Redirect the user to the OAuth provider's authorization page.
     * Returns a redirect URL.
     */
    redirect(): string;

    /**
     * Get the user from the callback code.
     */
    user(code: string): Promise<SocialiteUser>;

    /**
     * Get the user from an existing access token.
     */
    userFromToken(token: string): Promise<SocialiteUser>;

    /**
     * Set the scopes for the authorization request.
     */
    scopes(scopes: string[]): this;

    /**
     * Enable stateless mode (no session state verification).
     */
    stateless(): this;

    /**
     * Add additional parameters to the authorization request.
     */
    with(params: Record<string, string>): this;
}

export interface SocialiteConfig {
    providers: Record<string, ProviderConfig>;
}
