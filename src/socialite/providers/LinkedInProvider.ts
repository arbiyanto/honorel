/**
 * LinkedIn OAuth Provider
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class LinkedInProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://www.linkedin.com/oauth/v2/authorization';
    }

    protected get tokenUrl(): string {
        return 'https://www.linkedin.com/oauth/v2/accessToken';
    }

    protected get userInfoUrl(): string {
        return 'https://api.linkedin.com/v2/userinfo';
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
