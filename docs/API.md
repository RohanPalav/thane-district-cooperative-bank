# API (`/api/v1`)

Success: `{ "data": ..., "meta": { total, page, pageSize, pages } }`. Error: `{ "error": { code, message, fields? } }`.
Every change from a signed-in client needs the `X-CSRF-Token` header. `GET /health` reports database availability.

## Public (no sign-in)
| Method and path | Purpose |
|---|---|
| GET `/public/content` | Published content grouped by category |
| GET `/public/files/:id` | A file used by published content |
| POST `/public/enquiries` | `CALLBACK` {name, mobile, message?}; `CONTACT` {name, mobile, email, message}; `SERVICE_REGISTRATION` {name, customerNumber, accountNumber, serviceType}. 8 per 10 minutes per address |

## Sign in and own account
| Method and path | Purpose |
|---|---|
| GET `/auth/captcha` | New CAPTCHA |
| POST `/auth/login` | {loginId, password, captchaId, captcha} returns challengeId |
| POST `/auth/verify-otp` | {challengeId, otp} sets the cookie, returns csrfToken |
| GET `/auth/me`, POST `/auth/logout` | Session |
| GET, PATCH `/profile`; POST `/profile/password` | Own details and password |

## Administration (permission required)
| Path | Operations | Permission |
|---|---|---|
| `/admin/administrators` | list, get, create, update, `:id/reset-password`, `:id/unlock` | admins.view / admins.manage |
| `/admin/roles` | list, `permissions`, create, update, delete | roles.manage (list: admins.view) |
| `/content/types`, `/content/types/:type/items`, `/content/items/:id` | browse, create | content.<type>.edit or approve |
| `/content/items/:id/versions` | propose a change or archive | edit |
| `/content/versions`, `/content/versions/:id` | queue and history; edit a draft | edit |
| `/content/versions/:id/{submit,withdraw,approve,reject,publish,restore}` | workflow | edit or approve |
| `/files`, `/files/:id` | upload, preview | any content permission |
| `/enquiries`, `/enquiries/:id`, `:id/reveal` | list, detail, status, reveal numbers | enquiries.view / manage / sensitive |
| `/audit-logs`, `/audit-logs/filters`, `/audit-logs/:id` | read only | audit.view |
| `/notifications`, `unread-count`, `read-all`, `:id`, `:id/read` | own notifications | signed in |
| `/dashboard?days=7..365` | statistics, limited to what you may see | signed in |
