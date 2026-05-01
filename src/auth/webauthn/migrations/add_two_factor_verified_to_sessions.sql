-- Migration template: Add 2FA verified timestamp to sessions table

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS two_factor_verified_at TIMESTAMPTZ;
