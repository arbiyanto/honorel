/**
 * Instagram OAuth Provider (via Facebook/Meta)
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class InstagramProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://api.instagram.com/oauth/authorize';
    }

    protected get tokenUrl(): string {
        return 'https://api.instagram.com/oauth/access_token';
    }

    protected get userInfoUrl(): string {
        return 'https://graph.instagram.com/me';
    }

    protected get defaultScopes(): string[] {
        return ['user_profile', 'user_media'];
    }

    protected get scopeSeparator(): string {
        return ',';
    }

    protected async getUserByToken(token: string): Promise<Record<string, unknown>> {
        const url = `${this.userInfoUrl}?fields=id,username&access_token=${token}`;
        const response = await fetch(url);

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to get user info: ${error}`);
        }

        return response.json() as Promise<Record<string, unknown>>;
    }

    protected mapUserToObject(
        user: Record<string, unknown>,
        token: string,
        refreshToken: string | null,
        expiresIn: number | null
    ): SocialiteUser {
        return {
            id: user.id as string,
            nickname: (user.username as string) || null,
            name: (user.username as string) || null,
            email: null, // Instagram doesn't provide email
            avatar: null,
            token,
            refreshToken,
            expiresIn,
            raw: user,
        };
    }
}
