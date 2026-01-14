/**
 * Honorel - Laravel/Symfony-inspired Framework for Hono + Bun
 *
 * Provides authentication, caching, storage, mail, queues,
 * notifications, scheduling, and middleware.
 */

// Auth
export {
    Auth,
    AuthManager,
    configureAuth,
    register,
    loginWithCredentials,
    createSession,
    validateSession,
    logout,
    createApiToken,
    validateApiToken,
    revokeApiToken,
    requestPasswordReset,
    resetPassword,
    requestEmailVerification,
    verifyEmail,
    auth,
    optionalAuth,
    requireAbility,
    requireVerifiedEmail,
    authRoutes,
    createAuthRoutes,
    // Built-in adapter
    DrizzleAuthAdapter,
} from './auth';

export type {
    AuthUser,
    AuthDatabaseAdapter,
    SessionData,
    ApiTokenData,
    CreateUserData,
    CreateSessionData,
    CreateApiTokenData,
    CreateTeamData,
    // Adapter config types
    DrizzleAuthSchema,
    DrizzleAdapterConfig,
} from './auth';

// Cache
export {
    cache,
    setCacheDriver,
    getCacheDriver,
    configureCacheFromEnv,
    MemoryDriver,
    RedisDriver,
    createRedisDriver,
} from './cache';

export type { CacheDriver } from './cache';

// Storage
export {
    storage,
    disk,
    registerDisk,
    setDefaultDisk,
    configureStorageFromEnv,
    LocalDriver,
    S3Driver,
    createS3Driver,
    createR2Driver,
} from './storage';

export type { StorageDriver, PutOptions } from './storage';

// Mail
export {
    mail,
    setMailDriver,
    configureMailFromEnv,
    LogDriver as MailLogDriver,
    ResendDriver,
} from './mail';

export type { MailDriver, MailMessage, MailResult } from './mail';

// Queue
export {
    queue,
    setQueueDriver,
    configureQueueFromEnv,
    registerJobHandler,
    SyncDriver,
    MemoryQueueDriver,
    RedisQueueDriver,
    createRedisQueue,
} from './queue';

export type { QueueDriver, Job } from './queue';

// Notifications
export {
    notify,
    notifyAll,
    registerChannel,
    MailChannel,
    DatabaseChannel,
} from './notifications';

export type { NotificationChannel, Notifiable, Notification } from './notifications';

// Scheduler
export { scheduler, schedule, startScheduler, stopScheduler, getScheduledTasks } from './scheduler';

// Middleware
export {
    csrf,
    getCsrfTokenHandler,
    rateLimiter,
    standardRateLimiter,
    strictRateLimiter,
    authRateLimiter,
    aiRateLimiter,
    clearRateLimitStore,
    trimStringsMiddleware,
    getNormalizedBody,
    trustProxy,
    trustLocalProxy,
    trustAllProxies,
    trustSingleProxy,
    requestId,
    loggerMiddleware,
    Logger,
    logger,
} from './middleware';

// Throttle (Rate Limiting)
export { throttle, clearRateLimit, getRateLimitStatus } from './middleware/throttle';

export type { LogLevel } from './middleware';

// Support utilities
export {
    hashPassword,
    verifyPassword,
    generateToken,
    hashToken,
    uuid,
    ApiError,
    Errors,
} from './support';

export type { ErrorCode } from './support';

// Socialite (OAuth)
export {
    Socialite,
    SocialiteManager,
    AbstractProvider,
    GoogleProvider,
    AppleProvider,
    InstagramProvider,
    NaverProvider,
    TikTokProvider,
    KakaoProvider,
    LineProvider,
    WeChatProvider,
} from './socialite';

export type {
    SocialiteUser,
    SocialiteProvider,
    ProviderConfig,
    SocialiteConfig,
    AppleProviderConfig,
} from './socialite';

// Pulse (Monitoring)
export {
    Pulse,
    pulseRoutes,
    pulsePerformance,
    recordPulseException,
} from './pulse';

// Database
export { BaseModel, Factory, Seeder } from './database';

// Migration
export { Migration, Schema, TableBuilder, MigrationRunner } from './migration';

// CLI
export { cli, CLI, Command } from './cli';
export * from './cli/commands';

