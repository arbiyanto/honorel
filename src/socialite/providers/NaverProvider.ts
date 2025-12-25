/**
 * Naver OAuth Provider
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class NaverProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://nid.naver.com/oauth2.0/authorize';
    }

    protected get tokenUrl(): string {
        return 'https://nid.naver.com/oauth2.0/token';
    }

    protected get userInfoUrl(): string {
        return 'https://openapi.naver.com/v1/nid/me';
    }

    protected get defaultScopes(): string[] {
        return [];
    }

    protected mapUserToObject(
        data: Record<string, unknown>,
        token: string,
        refreshToken: string | null,
        expiresIn: number | null
    ): SocialiteUser {
        const user = (data.response as Record<string, unknown>) || data;
        return {
            id: user.id as string,
            nickname: (user.nickname as string) || null,
            name: (user.name as string) || null,
            email: (user.email as string) || null,
            avatar: (user.profile_image as string) || null,
            token,
            refreshToken,
            expiresIn,
            raw: data,
        };
    }
}
