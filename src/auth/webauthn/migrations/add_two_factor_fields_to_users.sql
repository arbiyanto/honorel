-- Migration template: Add 2FA fields to users table

ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS default_two_factor_method TEXT;  -- 'totp' | 'passkey' | NULL
