# Testing

## Automated (server)
`npm test` creates a temporary database, applies migrations and audit triggers, runs the tests, then drops it.
The MySQL account needs permission to create databases. Set `TEST_DATABASE_SERVER` (default `mysql://root@127.0.0.1:3307`).

Covered: sign-in, CAPTCHA, lockout, OTP limits, sessions, CSRF and origin, password change, permissions and escalation, last Super Administrator, approval workflow and public visibility, upload checks, enquiry to resolution, encryption and reveal logging, audit immutability.

## Other checks
`cd server && npm run typecheck && npm run build`; `cd client && npm run build && npx oxlint src`.

There are no automated frontend tests. See PROGRESS.md for what was checked by hand.
