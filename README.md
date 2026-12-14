# Thane District Central Co-operative Bank website

The public website (English and Marathi) with an administration panel and its backend.

| Folder | Contents |
|---|---|
| `client/` | React 19 + Vite + Tailwind. Public site, and the admin panel under `/admin` |
| `server/` | Node.js, Express, TypeScript, Prisma, MySQL API under `/api/v1` |
| `docs/` | Architecture, database, API, security, workflow, setup and progress notes |

Start with [docs/SETUP.md](docs/SETUP.md). Current status and open items: [docs/PROGRESS.md](docs/PROGRESS.md).

**Not ready for production:** no SMS provider is implemented, so the server refuses to start with `NODE_ENV=production`.
