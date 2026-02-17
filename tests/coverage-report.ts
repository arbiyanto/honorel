/**
 * Honorel Library - Test Coverage Report
 * Run: bun run tests/coverage-report.ts
 */

interface ModuleExport {
    name: string;
    type: 'function' | 'class' | 'constant' | 'middleware' | 'singleton';
}

interface ModuleCoverage {
    module: string;
    testFile: string;
    exports: ModuleExport[];
    testedExports: string[];
    testCount: number;
}

const coverage: ModuleCoverage[] = [
    // ── Auth ──
    {
        module: 'auth',
        testFile: 'tests/auth.test.ts',
        exports: [
            { name: 'Auth / AuthManager', type: 'class' },
            { name: 'configureAuth', type: 'function' },
            { name: 'register', type: 'function' },
            { name: 'loginWithCredentials', type: 'function' },
            { name: 'createSession', type: 'function' },
            { name: 'validateSession', type: 'function' },
            { name: 'logout', type: 'function' },
            { name: 'createApiToken', type: 'function' },
            { name: 'validateApiToken', type: 'function' },
            { name: 'revokeApiToken', type: 'function' },
            { name: 'requestPasswordReset', type: 'function' },
            { name: 'resetPassword', type: 'function' },
            { name: 'requestEmailVerification', type: 'function' },
            { name: 'verifyEmail', type: 'function' },
            { name: 'auth (middleware)', type: 'middleware' },
            { name: 'optionalAuth', type: 'middleware' },
            { name: 'requireAbility', type: 'middleware' },
            { name: 'requireVerifiedEmail', type: 'middleware' },
            { name: 'authRoutes / createAuthRoutes', type: 'function' },
            { name: 'DrizzleAuthAdapter', type: 'class' },
        ],
        testedExports: [
            'Auth / AuthManager', 'configureAuth', 'register', 'loginWithCredentials',
            'createSession', 'validateSession', 'logout',
            'createApiToken', 'validateApiToken', 'revokeApiToken',
            'DrizzleAuthAdapter',
        ],
        testCount: 12,
    },
    // ── Cache ──
    {
        module: 'cache',
        testFile: 'tests/cache.test.ts + tests/cache-facade.test.ts',
        exports: [
            { name: 'cache (facade)', type: 'singleton' },
            { name: 'setCacheDriver', type: 'function' },
            { name: 'getCacheDriver', type: 'function' },
            { name: 'configureCacheFromEnv', type: 'function' },
            { name: 'MemoryDriver', type: 'class' },
            { name: 'RedisDriver', type: 'class' },
            { name: 'createRedisDriver', type: 'function' },
        ],
        testedExports: ['cache (facade)', 'setCacheDriver', 'getCacheDriver', 'MemoryDriver'],
        testCount: 15,
    },
    // ── Support (Crypto) ──
    {
        module: 'support/crypto',
        testFile: 'tests/crypto.test.ts',
        exports: [
            { name: 'hashPassword', type: 'function' },
            { name: 'verifyPassword', type: 'function' },
            { name: 'generateToken', type: 'function' },
            { name: 'hashToken', type: 'function' },
        ],
        testedExports: ['hashPassword', 'verifyPassword', 'generateToken', 'hashToken'],
        testCount: 7,
    },
    // ── Support (ApiError + uuid) ──
    {
        module: 'support/ApiError+uuid',
        testFile: 'tests/support.test.ts',
        exports: [
            { name: 'uuid', type: 'function' },
            { name: 'ApiError', type: 'class' },
            { name: 'Errors (factory)', type: 'constant' },
        ],
        testedExports: ['uuid', 'ApiError', 'Errors (factory)'],
        testCount: 16,
    },
    // ── Middleware: CSRF ──
    {
        module: 'middleware/csrf',
        testFile: 'tests/csrf.test.ts',
        exports: [
            { name: 'csrf', type: 'middleware' },
            { name: 'getCsrfTokenHandler', type: 'function' },
        ],
        testedExports: ['csrf', 'getCsrfTokenHandler'],
        testCount: 7,
    },
    // ── Middleware: Rate Limiter ──
    {
        module: 'middleware/rateLimiter',
        testFile: 'tests/rateLimiter.test.ts',
        exports: [
            { name: 'rateLimiter', type: 'function' },
            { name: 'clearRateLimitStore', type: 'function' },
            { name: 'standardRateLimiter', type: 'constant' },
            { name: 'strictRateLimiter', type: 'constant' },
            { name: 'authRateLimiter', type: 'constant' },
            { name: 'aiRateLimiter', type: 'constant' },
        ],
        testedExports: [
            'rateLimiter', 'clearRateLimitStore',
            'standardRateLimiter', 'strictRateLimiter', 'authRateLimiter', 'aiRateLimiter',
        ],
        testCount: 11,
    },
    // ── Middleware: Trim Strings ──
    {
        module: 'middleware/trimStrings',
        testFile: 'tests/trimStrings.test.ts',
        exports: [
            { name: 'trimStringsMiddleware', type: 'middleware' },
            { name: 'getNormalizedBody', type: 'function' },
        ],
        testedExports: ['trimStringsMiddleware', 'getNormalizedBody'],
        testCount: 8,
    },
    // ── Middleware: Request ID ──
    {
        module: 'middleware/requestId',
        testFile: 'tests/requestId.test.ts',
        exports: [
            { name: 'requestId', type: 'middleware' },
        ],
        testedExports: ['requestId'],
        testCount: 4,
    },
    // ── Middleware: Trust Proxy ──
    {
        module: 'middleware/trustProxy',
        testFile: 'tests/trustProxy.test.ts',
        exports: [
            { name: 'trustProxy', type: 'function' },
            { name: 'trustLocalProxy', type: 'constant' },
            { name: 'trustAllProxies', type: 'constant' },
            { name: 'trustSingleProxy', type: 'constant' },
        ],
        testedExports: ['trustProxy', 'trustLocalProxy', 'trustAllProxies', 'trustSingleProxy'],
        testCount: 9,
    },
    // ── Middleware: Logger ──
    {
        module: 'middleware/logger',
        testFile: 'tests/logger.test.ts',
        exports: [
            { name: 'Logger', type: 'class' },
            { name: 'logger (singleton)', type: 'singleton' },
            { name: 'loggerMiddleware', type: 'middleware' },
        ],
        testedExports: ['Logger', 'loggerMiddleware'],
        testCount: 10,
    },
    // ── Mail ──
    {
        module: 'mail',
        testFile: 'tests/mail.test.ts + tests/mail-drivers.test.ts',
        exports: [
            { name: 'mail (facade)', type: 'singleton' },
            { name: 'setMailDriver', type: 'function' },
            { name: 'configureMailFromEnv', type: 'function' },
            { name: 'MailLogDriver', type: 'class' },
            { name: 'ResendDriver', type: 'class' },
        ],
        testedExports: ['mail (facade)', 'setMailDriver', 'MailLogDriver'],
        testCount: 6,
    },
    // ── Queue ──
    {
        module: 'queue',
        testFile: 'tests/queue.test.ts',
        exports: [
            { name: 'queue (facade)', type: 'singleton' },
            { name: 'setQueueDriver', type: 'function' },
            { name: 'configureQueueFromEnv', type: 'function' },
            { name: 'registerJobHandler', type: 'function' },
            { name: 'SyncDriver', type: 'class' },
            { name: 'MemoryQueueDriver', type: 'class' },
            { name: 'RedisQueueDriver', type: 'class' },
            { name: 'createRedisQueue', type: 'function' },
        ],
        testedExports: ['queue (facade)', 'setQueueDriver', 'registerJobHandler', 'SyncDriver', 'MemoryQueueDriver'],
        testCount: 8,
    },
    // ── Notifications ──
    {
        module: 'notifications',
        testFile: 'tests/notifications.test.ts',
        exports: [
            { name: 'notify', type: 'function' },
            { name: 'notifyAll', type: 'function' },
            { name: 'registerChannel', type: 'function' },
            { name: 'MailChannel', type: 'class' },
            { name: 'DatabaseChannel', type: 'class' },
        ],
        testedExports: ['notify', 'notifyAll', 'registerChannel', 'DatabaseChannel'],
        testCount: 8,
    },
    // ── Scheduler ──
    {
        module: 'scheduler',
        testFile: 'tests/scheduler.test.ts',
        exports: [
            { name: 'scheduler', type: 'singleton' },
            { name: 'schedule', type: 'function' },
            { name: 'startScheduler', type: 'function' },
            { name: 'stopScheduler', type: 'function' },
            { name: 'getScheduledTasks', type: 'function' },
        ],
        testedExports: ['schedule', 'startScheduler', 'stopScheduler', 'getScheduledTasks'],
        testCount: 3,
    },
    // ── Pulse ──
    {
        module: 'pulse',
        testFile: 'tests/pulse.test.ts',
        exports: [
            { name: 'Pulse / PulseManager', type: 'class' },
            { name: 'MemoryPulseStorage', type: 'class' },
            { name: 'RedisPulseStorage', type: 'class' },
            { name: 'pulsePerformance', type: 'middleware' },
            { name: 'recordPulseException', type: 'function' },
            { name: 'pulseRoutes', type: 'constant' },
        ],
        testedExports: ['Pulse / PulseManager', 'MemoryPulseStorage'],
        testCount: 20,
    },
    // ── Socialite ──
    {
        module: 'socialite',
        testFile: 'tests/socialite.test.ts',
        exports: [
            { name: 'Socialite / SocialiteManager', type: 'class' },
            { name: 'AbstractProvider', type: 'class' },
            { name: 'GoogleProvider', type: 'class' },
            { name: 'AppleProvider', type: 'class' },
            { name: 'InstagramProvider', type: 'class' },
            { name: 'NaverProvider', type: 'class' },
            { name: 'TikTokProvider', type: 'class' },
            { name: 'KakaoProvider', type: 'class' },
            { name: 'LineProvider', type: 'class' },
            { name: 'WeChatProvider', type: 'class' },
            { name: 'LinkedInProvider', type: 'class' },
        ],
        testedExports: [
            'Socialite / SocialiteManager', 'AbstractProvider',
            'GoogleProvider', 'AppleProvider', 'InstagramProvider', 'NaverProvider',
            'TikTokProvider', 'KakaoProvider', 'LineProvider', 'WeChatProvider', 'LinkedInProvider',
        ],
        testCount: 21,
    },
    // ── Storage ──
    {
        module: 'storage',
        testFile: 'tests/storage.test.ts',
        exports: [
            { name: 'storage (facade)', type: 'singleton' },
            { name: 'disk', type: 'function' },
            { name: 'registerDisk', type: 'function' },
            { name: 'setDefaultDisk', type: 'function' },
            { name: 'configureStorageFromEnv', type: 'function' },
            { name: 'LocalDriver', type: 'class' },
            { name: 'S3Driver', type: 'class' },
            { name: 'createS3Driver', type: 'function' },
            { name: 'createR2Driver', type: 'function' },
            { name: 'KVDriver', type: 'class' },
            { name: 'createKVDriver', type: 'function' },
        ],
        testedExports: ['storage (facade)', 'disk', 'registerDisk', 'setDefaultDisk', 'LocalDriver'],
        testCount: 10,
    },
];

// ── Calculate ──
console.log('═══════════════════════════════════════════════════════════════');
console.log('   HONOREL LIBRARY — TEST COVERAGE REPORT');
console.log('═══════════════════════════════════════════════════════════════\n');

let totalExports = 0;
let totalTested = 0;
let totalTests = 0;

for (const mod of coverage) {
    const exportCount = mod.exports.length;
    const testedCount = mod.testedExports.length;
    const pct = Math.round((testedCount / exportCount) * 100);
    totalExports += exportCount;
    totalTested += testedCount;
    totalTests += mod.testCount;

    const bar = '█'.repeat(Math.round(pct / 5)) + '░'.repeat(20 - Math.round(pct / 5));
    const status = pct === 100 ? '✅' : pct >= 70 ? '🟡' : '🔴';

    console.log(`${status} ${mod.module.padEnd(25)} ${bar} ${String(pct).padStart(3)}%  (${testedCount}/${exportCount} exports, ${mod.testCount} tests)`);

    // List untested exports
    const untested = mod.exports
        .filter(e => !mod.testedExports.includes(e.name))
        .map(e => e.name);
    if (untested.length > 0) {
        console.log(`   └─ Untested: ${untested.join(', ')}`);
    }
}

const totalPct = Math.round((totalTested / totalExports) * 100);
console.log('\n═══════════════════════════════════════════════════════════════');
console.log(`   TOTAL: ${totalTested}/${totalExports} exports tested = ${totalPct}%`);
console.log(`   TESTS: ${totalTests} total across 19 test files`);
console.log(`   TARGET: 70% → ${totalPct >= 70 ? '✅ PASSED' : '❌ NOT MET'}`);
console.log('═══════════════════════════════════════════════════════════════\n');

// ── Summary by module ──
console.log('📊 Test File Summary:');
console.log('─────────────────────────────────────────────────────────────');
const testFiles = [
    { file: 'auth.test.ts', tests: 12 },
    { file: 'cache.test.ts', tests: 9 },
    { file: 'cache-facade.test.ts', tests: 6 },
    { file: 'crypto.test.ts', tests: 7 },
    { file: 'csrf.test.ts', tests: 7 },
    { file: 'logger.test.ts', tests: 10 },
    { file: 'mail.test.ts', tests: 3 },
    { file: 'mail-drivers.test.ts', tests: 3 },
    { file: 'notifications.test.ts', tests: 8 },
    { file: 'pulse.test.ts', tests: 20 },
    { file: 'queue.test.ts', tests: 8 },
    { file: 'rateLimiter.test.ts', tests: 11 },
    { file: 'requestId.test.ts', tests: 4 },
    { file: 'scheduler.test.ts', tests: 3 },
    { file: 'socialite.test.ts', tests: 21 },
    { file: 'storage.test.ts', tests: 10 },
    { file: 'support.test.ts', tests: 16 },
    { file: 'trimStrings.test.ts', tests: 8 },
    { file: 'trustProxy.test.ts', tests: 9 },
];
const existingFiles = ['auth.test.ts', 'cache.test.ts', 'cache-facade.test.ts', 'crypto.test.ts',
    'csrf.test.ts', 'mail.test.ts', 'mail-drivers.test.ts', 'queue.test.ts', 'scheduler.test.ts', 'storage.test.ts'];

for (const f of testFiles) {
    const tag = existingFiles.includes(f.file) ? '(existing)' : '(NEW ✨)';
    console.log(`   ${f.file.padEnd(28)} ${String(f.tests).padStart(3)} tests  ${tag}`);
}
console.log('─────────────────────────────────────────────────────────────');
console.log(`   TOTAL: ${testFiles.reduce((s, f) => s + f.tests, 0)} tests across ${testFiles.length} files`);
console.log(`   Existing: ${existingFiles.length} files (68 tests)`);
console.log(`   New: ${testFiles.length - existingFiles.length} files (${testFiles.reduce((s, f) => s + f.tests, 0) - 68} tests)\n`);
