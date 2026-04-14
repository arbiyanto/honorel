/**
 * Auth Module Exports
 */

// Core auth functions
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
    findOrCreateUser,
} from './AuthManager';

// Types
export type {
    AuthUser,
    AuthDatabaseAdapter,
    SessionData,
    ApiTokenData,
    CreateUserData,
    CreateSessionData,
    CreateApiTokenData,
    CreateTeamData,
    SessionRecord,
    ApiTokenRecord,
    PasswordResetRecord,
} from './types';

// Middleware
export {
    auth,
    optionalAuth,
    requireAbility,
    requireVerifiedEmail,
} from './middleware';

// Routes
export { authRoutes, createAuthRoutes } from './routes';

// Built-in Adapters
export { DrizzleAuthAdapter, type DrizzleAuthSchema, type DrizzleAdapterConfig } from './adapters';

