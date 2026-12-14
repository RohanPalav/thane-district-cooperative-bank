# Authentication and security

1. Login ID, password and a 6-digit CAPTCHA (single use, 3 minutes).
2. A one-time password (5 minutes, 5 attempts).

- Passwords: Argon2id; at least 12 characters with upper and lower case, a number and a symbol. Temporary passwords must be changed at first sign-in.
- Five failed passwords lock an account for 15 minutes.
- Session cookie: HttpOnly, SameSite=Strict, `Secure` and `__Host-` prefix in production. Nothing is kept in localStorage.
- A session lasts until **Sign out**. There is no idle or daily time limit. Closing the admin tab (or leaving for another address) ends it 2 minutes later unless the panel is opened again. A browser that crashes or loses power cannot say it closed, so such a session ends after 7 days of silence.
- Because there is no idle time-out, an unattended computer stays signed in: lock the screen.
- CSRF: per-session token plus an Origin check.
- Rate limits are kept in memory, so they apply per server process.

## OTP
`OTP_PROVIDER=fixed` with `FIXED_OTP=111111` is for development and demonstration. The server refuses it when `NODE_ENV=production`, and `NODE_ENV` defaults to production.

**To go live:** implement an SMS sender in `server/src/modules/auth/otp.ts` (random code, send to the administrator's mobile), then allow `OTP_PROVIDER=sms` in `config/env.ts`. Until then production cannot start.

The CAPTCHA deters casual automation only. It is not a substitute for network controls on the admin panel.
