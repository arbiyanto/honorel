/**
 * Google OAuth Provider
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class GoogleProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://accounts.google.com/o/oauth2/v2/auth';
    }

    protected get tokenUrl(): string {
        return 'https://oauth2.googleapis.com/token';
    }

    protected get userInfoUrl(): string {
        return 'https://www.googleapis.com/oauth2/v3/userinfo';
    }

    protected get defaultScopes(): string[] {
        return ['openid', 'profile', 'email'];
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
            avatar: (user.picture as string) || null,
            token,
            refreshToken,
            expiresIn,
            raw: user,
        };
    }
}
