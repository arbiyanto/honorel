-- Migration template: two_factor_challenges table
-- Pending 2FA challenges during login (short-lived)

CREATE TABLE IF NOT EXISTS two_factor_challenges (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    method TEXT NOT NULL,  -- 'totp' or 'passkey'
    challenge_data TEXT,   -- JSON: WebAuthn challenge or TOTP placeholder
    verified BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_challenges_user_id ON two_factor_challenges(user_id);
