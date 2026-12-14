# Environment configuration

Copy `server/.env.example` to `server/.env`. Never commit `.env`.

| Variable | Meaning |
|---|---|
| NODE_ENV | development, test, demo or production (default production) |
| PORT | API port (4000) |
| DATABASE_URL | MySQL 8 connection string |
| DATA_ENCRYPTION_KEY | 32 bytes, base64. **Back it up.** Without it stored account numbers cannot be read |
| OTP_PROVIDER, FIXED_OTP | See AUTHENTICATION.md |
| STORAGE_DIR, MAX_UPLOAD_MB | Uploaded files |
| ALLOWED_ORIGINS | Extra browser origins, comma separated; empty for same origin |
| TRUST_PROXY | Number of reverse proxies in front |
| SESSION_CLOSE_GRACE_MINUTES | Minutes to reopen a closed tab before sign-out (2) |
| SESSION_ABANDONED_DAYS | Ends a session the browser stopped reporting on (7) |
| SUPERADMIN_LOGIN_ID, _NAME, _PASSWORD | Read once by the bootstrap script; remove afterwards |

Client (development only): `API_PROXY_TARGET` overrides `http://localhost:4000`.
