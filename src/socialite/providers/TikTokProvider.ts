/**
 * TikTok OAuth Provider
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class TikTokProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://www.tiktok.com/v2/auth/authorize/';
    }

    protected get tokenUrl(): string {
        return 'https://open.tiktokapis.com/v2/oauth/token/';
    }

    protected get userInfoUrl(): string {
        return 'https://open.tiktokapis.com/v2/user/info/';
    }

    protected get defaultScopes(): string[] {
        return ['user.info.basic'];
    }

    protected get scopeSeparator(): string {
        return ',';
    }

    redirect(): string {
        const params = new URLSearchParams({
            client_key: this.config.clientId,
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

    protected async getAccessToken(code: string): Promise<{ accessToken: string; refreshToken: string | null; expiresIn: number | null }> {
        const response = await fetch(this.tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                client_key: this.config.clientId,
                client_secret: this.config.clientSecret,
                redirect_uri: this.config.redirectUrl,
                code,
                grant_type: 'authorization_code',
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
        };
    }

    protected async getUserByToken(token: string): Promise<Record<string, unknown>> {
        const url = `${this.userInfoUrl}?fields=open_id,avatar_url,display_name`;
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${token}`,
            },
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to get user info: ${error}`);
        }

        const result = await response.json() as Record<string, unknown>;
        return ((result.data as Record<string, unknown>)?.user as Record<string, unknown>) || result;
    }

    protected mapUserToObject(
        user: Record<string, unknown>,
        token: string,
        refreshToken: string | null,
        expiresIn: number | null
    ): SocialiteUser {
        return {
            id: user.open_id as string,
            nickname: (user.display_name as string) || null,
            name: (user.display_name as string) || null,
            email: null,
            avatar: (user.avatar_url as string) || null,
            token,
            refreshToken,
            expiresIn,
            raw: user,
        };
    }
}
