/**
 * LINE OAuth Provider
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class LineProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://access.line.me/oauth2/v2.1/authorize';
    }

    protected get tokenUrl(): string {
        return 'https://api.line.me/oauth2/v2.1/token';
    }

    protected get userInfoUrl(): string {
        return 'https://api.line.me/v2/profile';
    }

    protected get defaultScopes(): string[] {
        return ['profile', 'openid', 'email'];
    }

    protected mapUserToObject(
        user: Record<string, unknown>,
        token: string,
        refreshToken: string | null,
        expiresIn: number | null
    ): SocialiteUser {
        return {
            id: user.userId as string,
            nickname: (user.displayName as string) || null,
            name: (user.displayName as string) || null,
            email: (user.email as string) || null,
            avatar: (user.pictureUrl as string) || null,
            token,
            refreshToken,
            expiresIn,
            raw: user,
        };
    }
}
