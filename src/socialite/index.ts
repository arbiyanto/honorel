/**
 * Socialite Module
 * Laravel Socialite-like OAuth adapter system
 */

export { Socialite, SocialiteManager } from './SocialiteManager';
export { AbstractProvider } from './AbstractProvider';
export type {
    SocialiteUser,
    SocialiteProvider,
    ProviderConfig,
    SocialiteConfig
} from './types';

// Re-export providers for direct access
export {
    GoogleProvider,
    InstagramProvider,
    NaverProvider,
    TikTokProvider,
    KakaoProvider,
    LineProvider,
    WeChatProvider,
    AppleProvider,
    type AppleProviderConfig,
} from './providers';
