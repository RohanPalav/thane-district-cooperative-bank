# Deployment preparation

**Blocked until an SMS provider is implemented** (see AUTHENTICATION.md).

1. `client`: `npm ci && npm run build`; serve `client/dist` from a web server that returns `index.html` for unknown paths.
2. `server`: `npm ci && npm run build`; `npm run db:migrate && npm run db:harden`; `npm start` under a process supervisor.
3. Proxy `/api` to the server on the same host name; HTTPS only; set `TRUST_PROXY=1`.
4. Database account with data rights only (no DROP or ALTER) for the running application.
5. Back up the database, `STORAGE_DIR` and `DATA_ENCRYPTION_KEY` together.
6. Restrict `/admin` to the bank's network or VPN if possible.

Before launch the bank should: check all imported wording and the draft branch and ATM lists, decide data retention for enquiries, review privacy notice and consent wording on forms, and arrange an independent security review. No claim of regulatory compliance is made.
