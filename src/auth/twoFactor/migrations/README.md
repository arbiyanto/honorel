# Two-Factor Authentication Migration Templates

These SQL templates show the expected table structure for TOTP-based 2FA.

**Do NOT run these directly.** Instead, add the schema to your Drizzle `schema.ts` and run `drizzle-kit generate` to create a proper migration.

## Reference

- `user_two_factor` — stores TOTP secrets per user (one row per user)
- See also: `../webauthn/migrations/` for passkey and challenge tables
- See also: `add_two_factor_fields_to_users.sql` for user table additions
