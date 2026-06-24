---
name: Manager auth system
description: New per-manager email+password auth replacing shared ADMIN_PASSWORD; plaintext passwords auto-upgraded to bcrypt on first login.
---

## Rule
Admin login now uses email + loginPassword (bcrypt) per-manager from `employeesTable` (isManager=true). The old single ADMIN_PASSWORD is no longer used.

**Super admin** is hardcoded as `nathipza@gmail.com` in `artifacts/api-server/src/lib/manager-token.ts` (SUPER_ADMIN_EMAIL constant).

## Token format
Signed JSON: `base64url(payload) + "." + HMAC-SHA256(payload, SESSION_SECRET)`. 30-day expiry. Carries `{ managerId, email, isSuperAdmin }`. Lives in `manager-token.ts`.

## Password migration
Login route detects plaintext (doesn't start with `$2b$`/`$2a$`) and auto-upgrades to bcrypt hash on successful first login. No manual migration needed.

## Permissions
- Super admin: full CRUD on all employees (managers + staff)
- Regular manager: read/edit own manager record only; full CRUD on staff records; cannot add/delete other managers
- `req.manager` attached by `requireAdmin` middleware after token verification

**Why:** User requirement to replace shared password with per-manager credentials; security requirement to hash passwords.

**How to apply:** When adding new protected routes, use `requireAdmin` middleware. Access `req.manager.isSuperAdmin` for permission checks. Never return `loginPassword` column in responses (use `hasLoginPassword: boolean` flag).
