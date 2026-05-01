-- Migration template: user_two_factor table
-- Stores TOTP secrets for two-factor authentication
-- One row per user

CREATE TABLE IF NOT EXISTS user_two_factor (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    secret TEXT NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT false,
    enabled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
