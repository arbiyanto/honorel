/**
 * Kakao OAuth Provider
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class KakaoProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://kauth.kakao.com/oauth/authorize';
    }

    protected get tokenUrl(): string {
        return 'https://kauth.kakao.com/oauth/token';
    }

    protected get userInfoUrl(): string {
        return 'https://kapi.kakao.com/v2/user/me';
    }

    protected get defaultScopes(): string[] {
        return ['profile_nickname', 'profile_image', 'account_email'];
    }

    protected mapUserToObject(
        data: Record<string, unknown>,
        token: string,
        refreshToken: string | null,
        expiresIn: number | null
    ): SocialiteUser {
        const kakaoAccount = (data.kakao_account as Record<string, unknown>) || {};
        const profile = (kakaoAccount.profile as Record<string, unknown>) || {};

        return {
            id: String(data.id),
            nickname: (profile.nickname as string) || null,
            name: (profile.nickname as string) || null,
            email: (kakaoAccount.email as string) || null,
            avatar: (profile.profile_image_url as string) || null,
            token,
            refreshToken,
            expiresIn,
            raw: data,
        };
    }
}
