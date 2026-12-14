# Local setup

Needs Node.js 22 or newer and MySQL 8.

1. Create the database and its user: put a password in `server/prisma/create-database.sql`, run that file as MySQL root (MySQL Workbench or the VS Code extension below), then put the same password back to `CHANGE_ME` before committing. In `server/.env` set
   `DATABASE_URL="mysql://tdcc_app:YOUR_PASSWORD@localhost:3306/tdcc_bank"` (write `@` as `%40`, `#` as `%23` inside the password).
2. Server:
```bash
cd server
npm install
cp .env.example .env        # set DATABASE_URL, DATA_ENCRYPTION_KEY, SUPERADMIN_*
npm run db:generate
npm run db:migrate
npm run db:harden
npm run seed                # imports the current website content
npm run bootstrap:superadmin
npm run dev                 # http://localhost:4000
```
3. Client, in a second terminal:
```bash
cd client
npm install
npm run dev                 # http://localhost:5173, admin at /admin
```
4. Sign in, change the temporary password, create roles, and add a second administrator to act as approver.

`npm run seed` skips categories that already have content, so it is safe to run again.

## Working with the database from VS Code
- **Data:** install a MySQL client extension (for example *MySQL* by Database Client, or *SQLTools* with its MySQL driver) and connect to localhost:3306, database `tdcc_bank`. Or run `npm run db:studio` in `server` for Prisma Studio in the browser.
- **Structure:** edit `server/prisma/schema.prisma`, then run `npm run db:migrate:dev`. That command creates a temporary database, so run it with a root connection string. Commit the new folder under `prisma/migrations`.
- **Care:** direct edits skip validation, approval and the audit log, so change website content through the admin panel. Audit rows cannot be changed. Do not edit MySQL's own data files.
- Uploaded files are in `server/storage`, not in the database. Back up both.

## Forgotten Super Administrator password
Set `SUPERADMIN_PASSWORD` in `server/.env` to a new temporary password and run `npm run reset:superadmin`.

## Putting it on GitHub
Commit from the project root. `.env`, `node_modules`, `dist` and uploaded files are excluded by `.gitignore`.
