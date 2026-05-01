# WebAuthn / Passkey Migration Templates

These SQL templates show the expected table structure for WebAuthn passkey authentication.

**Do NOT run these directly.** Instead, add the schema to your Drizzle `schema.ts` and run `drizzle-kit generate` to create a proper migration.

## Reference

- `passkeys` — stores WebAuthn credentials (multiple per user)
- `two_factor_challenges` — pending 2FA challenges during login
- `two_factor_recoveries` — recovery tokens for lost devices
- `add_two_factor_fields_to_users.sql` — user table additions
- `add_two_factor_verified_to_sessions.sql` — session table addition
