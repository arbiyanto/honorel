/**
 * Socialite Manager
 * Facade for managing OAuth providers
 */

import type { SocialiteConfig, SocialiteProvider } from './types';
import { GoogleProvider } from './providers/GoogleProvider';
import { LinkedInProvider } from './providers/LinkedInProvider';
import { InstagramProvider } from './providers/InstagramProvider';
import { NaverProvider } from './providers/NaverProvider';
import { TikTokProvider } from './providers/TikTokProvider';
import { KakaoProvider } from './providers/KakaoProvider';
import { LineProvider } from './providers/LineProvider';
import { WeChatProvider } from './providers/WeChatProvider';
import { AppleProvider } from './providers/AppleProvider';

type ProviderName = 'google' | 'linkedin' | 'instagram' | 'naver' | 'tiktok' | 'kakao' | 'line' | 'wechat' | 'apple';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const providerMap: Record<ProviderName, new (config: any) => SocialiteProvider> = {
    google: GoogleProvider,
    linkedin: LinkedInProvider,
    instagram: InstagramProvider,
    naver: NaverProvider,
    tiktok: TikTokProvider,
    kakao: KakaoProvider,
    line: LineProvider,
    wechat: WeChatProvider,
    apple: AppleProvider,
};

export class SocialiteManager {
    private config: SocialiteConfig = { providers: {} };

    /**
     * Configure the Socialite manager with provider credentials.
     */
    configure(config: SocialiteConfig): void {
        this.config = config;
    }

    /**
     * Get a provider instance by name.
     */
    driver(name: ProviderName): SocialiteProvider {
        const providerConfig = this.config.providers[name];
        if (!providerConfig) {
            throw new Error(`Socialite provider "${name}" is not configured.`);
        }

        const ProviderClass = providerMap[name];
        if (!ProviderClass) {
            throw new Error(`Socialite provider "${name}" is not supported.`);
        }

        return new ProviderClass(providerConfig);
    }
}

// Export singleton instance
export const Socialite = new SocialiteManager();
