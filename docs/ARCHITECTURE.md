# Architecture

One Node process (a modular monolith), one MySQL database, one folder of uploaded files.

```
Browser ── React app (public site + /admin) ── /api/v1 ── Express ── Prisma ── MySQL
                                                              └── storage/ (uploads)
```

The site and API are served from the same origin (Vite proxy in development, a reverse proxy when deployed).

## Server layout (`server/src`)
- `config/` validated environment
- `lib/` database client, errors, audit, notifications, encryption, dates
- `middleware/` session, permission, origin, rate limit, error handling
- `modules/<area>/` routes and services: auth, profile, admins, roles, content, files, enquiries, notifications, audit, dashboard, public

## Client layout (`client/src`)
- `admin/` the administration panel (lazy loaded; does not render the public header or footer)
- `services/apiClient.js` the only place the API is called
- `context/PublicContent.jsx` published content for the public site

## Decisions
- **One content registry** (`server/src/modules/content/types.ts`). Validation, permissions and admin forms come from it. A new category is added there.
- **Server-side sessions with opaque tokens**, not JWTs, so sign-out and deactivation take effect at once.
- **Permissions are code, roles are data.** Staff create roles; they cannot invent permissions the code does not check.
- **Built-in fallback.** If the API is unreachable, or a category was never imported, the public site shows the content shipped in the code. While content is loading, managed lists are empty. Note: during an outage, visitors can therefore see older wording, including entries archived since.
- **Branches and ATMs:** only the previously shown selection is published. The rest of the full lists are imported as drafts for staff to check and publish.
- **Uploads** go to a local folder behind `modules/files/storage.ts`, which is the one place to change for object storage.
