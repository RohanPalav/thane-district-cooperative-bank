# Database

Schema: `server/prisma/schema.prisma`. Migrations: `server/prisma/migrations/`.

| Table | Purpose |
|---|---|
| Administrator, Role, Permission, RolePermission, AdminRole | Accounts and access |
| Session, CaptchaChallenge, LoginChallenge | Sign-in state (tokens and codes stored hashed) |
| ContentItem | One editable thing; points to its published version. Unique on (type, key) |
| ContentVersion | Every change, with who created, submitted, reviewed and published it. Unique on (item, version number) |
| StoredFile, ContentVersionFile | Uploaded files and the versions that use them |
| Enquiry, EnquiryEvent | Website submissions and their history. Customer and account numbers are AES-256-GCM encrypted |
| Notification, NotificationRead | Addressed to a permission or to one administrator; read state per person |
| AuditLog | Append-only |

## Audit protection
`npm run db:harden` adds MySQL triggers that reject UPDATE and DELETE on `AuditLog`. It must be run once after migrating.
On a server with binary logging, creating triggers needs `log_bin_trust_function_creators=1` or a privileged account.
Triggers do not stop someone with schema rights from dropping them: give the application account only SELECT, INSERT, UPDATE and DELETE.

## Not yet done
Expired sessions, challenges and unused uploads are not purged by a scheduled job. Enquiry retention period is a bank decision.
