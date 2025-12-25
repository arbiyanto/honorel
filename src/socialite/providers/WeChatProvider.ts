/**
 * WeChat OAuth Provider
 */

import { AbstractProvider } from '../AbstractProvider';
import type { SocialiteUser } from '../types';

export class WeChatProvider extends AbstractProvider {
    protected get authUrl(): string {
        return 'https://open.weixin.qq.com/connect/oauth2/authorize';
    }

    protected get tokenUrl(): string {
        return 'https://api.weixin.qq.com/sns/oauth2/access_token';
    }

    protected get userInfoUrl(): string {
        return 'https://api.weixin.qq.com/sns/userinfo';
    }

    protected get defaultScopes(): string[] {
        return ['snsapi_userinfo'];
    }

    redirect(): string {
        const params = new URLSearchParams({
            appid: this.config.clientId,
            redirect_uri: this.config.redirectUrl,
            response_type: 'code',
            scope: this.getScopes().join(this.scopeSeparator),
            ...this._parameters,
        });

        if (!this._stateless) {
            params.set('state', this.generateState());
        }

        return `${this.authUrl}?${params.toString()}#wechat_redirect`;
    }

    protected async getAccessToken(code: string): Promise<{ accessToken: string; refreshToken: string | null; expiresIn: number | null; openId?: string }> {
        const url = `${this.tokenUrl}?appid=${this.config.clientId}&secret=${this.config.clientSecret}&code=${code}&grant_type=authorization_code`;
        const response = await fetch(url);

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to get access token: ${error}`);
        }

        const data = await response.json() as Record<string, unknown>;

        if (data.errcode) {
            throw new Error(`WeChat error: ${data.errmsg}`);
        }

        return {
            accessToken: data.access_token as string,
            refreshToken: (data.refresh_token as string) || null,
            expiresIn: (data.expires_in as number) || null,
            openId: data.openid as string,
        };
    }

    async user(code: string): Promise<SocialiteUser> {
        const tokenData = await this.getAccessToken(code);
        const userData = await this.getUserByTokenAndOpenId(tokenData.accessToken, tokenData.openId!);
        return this.mapUserToObject(userData, tokenData.accessToken, tokenData.refreshToken, tokenData.expiresIn);
    }

    protected async getUserByTokenAndOpenId(token: string, openId: string): Promise<Record<string, unknown>> {
        const url = `${this.userInfoUrl}?access_token=${token}&openid=${openId}&lang=en`;
        const response = await fetch(url);

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to get user info: ${error}`);
        }

        return response.json() as Promise<Record<string, unknown>>;
    }

    protected async getUserByToken(_token: string): Promise<Record<string, unknown>> {
        throw new Error('WeChat requires openId to fetch user info. Use user(code) instead.');
    }

    protected mapUserToObject(
        user: Record<string, unknown>,
        token: string,
        refreshToken: string | null,
        expiresIn: number | null
    ): SocialiteUser {
        return {
            id: user.openid as string,
            nickname: (user.nickname as string) || null,
            name: (user.nickname as string) || null,
            email: null, // WeChat doesn't provide email
            avatar: (user.headimgurl as string) || null,
            token,
            refreshToken,
            expiresIn,
            raw: user,
        };
    }
}
