import { describe, test, expect, beforeEach } from 'bun:test';
import { SocialiteManager } from '../src/socialite/SocialiteManager';
import type { ProviderConfig } from '../src/socialite/types';

const testConfig: ProviderConfig = {
    clientId: 'test-client-id',
    clientSecret: 'test-client-secret',
    redirectUrl: 'http://localhost:3000/callback',
};

describe('SocialiteManager', () => {
    let socialite: SocialiteManager;

    beforeEach(() => {
        socialite = new SocialiteManager();
    });

    test('throws when provider is not configured', () => {
        expect(() => socialite.driver('google')).toThrow('not configured');
    });

    test('creates Google provider when configured', () => {
        socialite.configure({ providers: { google: testConfig } });
        const provider = socialite.driver('google');
        expect(provider).toBeTruthy();
    });

    test('creates LinkedIn provider when configured', () => {
        socialite.configure({ providers: { linkedin: testConfig } });
        const provider = socialite.driver('linkedin');
        expect(provider).toBeTruthy();
    });

    test('creates Apple provider when configured', () => {
        socialite.configure({ providers: { apple: testConfig } });
        const provider = socialite.driver('apple');
        expect(provider).toBeTruthy();
    });

    test('supports multiple providers simultaneously', () => {
        socialite.configure({
            providers: {
                google: testConfig,
                apple: { ...testConfig, clientId: 'apple-id' },
            },
        });
        const google = socialite.driver('google');
        const apple = socialite.driver('apple');
        expect(google).toBeTruthy();
        expect(apple).toBeTruthy();
    });
});

describe('Provider redirect URL generation', () => {
    let socialite: SocialiteManager;

    beforeEach(() => {
        socialite = new SocialiteManager();
        socialite.configure({
            providers: {
                google: testConfig,
                kakao: testConfig,
                line: testConfig,
                naver: testConfig,
            },
        });
    });

    test('Google redirect URL contains correct base', () => {
        const url = socialite.driver('google').redirect();
        expect(url).toContain('accounts.google.com');
        expect(url).toContain('client_id=test-client-id');
        expect(url).toContain('redirect_uri=');
        expect(url).toContain('response_type=code');
    });

    test('redirect URL includes state by default', () => {
        const url = socialite.driver('google').redirect();
        expect(url).toContain('state=');
    });

    test('stateless() removes state from redirect URL', () => {
        const url = socialite.driver('google').stateless().redirect();
        expect(url).not.toContain('state=');
    });

    test('scopes() overrides default scopes', () => {
        const url = socialite.driver('google').scopes(['email']).redirect();
        expect(url).toContain('scope=email');
    });

    test('with() adds custom parameters', () => {
        const url = socialite.driver('google').with({ prompt: 'consent' }).redirect();
        expect(url).toContain('prompt=consent');
    });

    test('chaining scopes, stateless, and with together', () => {
        const url = socialite.driver('google')
            .scopes(['profile', 'email'])
            .stateless()
            .with({ access_type: 'offline' })
            .redirect();
        expect(url).toContain('scope=profile+email');
        expect(url).not.toContain('state=');
        expect(url).toContain('access_type=offline');
    });

    test('Kakao redirect URL uses correct auth endpoint', () => {
        const url = socialite.driver('kakao').redirect();
        expect(url).toContain('kauth.kakao.com');
    });
});

describe('All supported providers', () => {
    const providerNames = [
        'google', 'linkedin', 'instagram', 'naver',
        'tiktok', 'kakao', 'line', 'wechat', 'apple',
    ] as const;

    for (const name of providerNames) {
        test(`${name} provider can be instantiated and generates redirect URL`, () => {
            const socialite = new SocialiteManager();
            socialite.configure({ providers: { [name]: testConfig } });
            const provider = socialite.driver(name);
            const url = provider.redirect();
            // TikTok uses client_key, WeChat uses appid, others use client_id
            expect(url).toContain('test-client-id');
            expect(url).toContain('response_type=code');
        });
    }
});
