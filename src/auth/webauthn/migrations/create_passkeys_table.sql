-- Migration template: passkeys table
-- Stores WebAuthn credentials for passkey authentication
-- Multiple passkeys per user

CREATE TABLE IF NOT EXISTS passkeys (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    credential_id TEXT NOT NULL UNIQUE,
    public_key BYTEA NOT NULL,
    counter INTEGER NOT NULL DEFAULT 0,
    transports TEXT[],
    aaguid TEXT,
    name TEXT,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_passkeys_user_id ON passkeys(user_id);
