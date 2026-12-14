import { z } from "zod";
import "../config/env.js";
import { audit } from "../lib/audit.js";
import { prisma } from "../lib/prisma.js";
import { hashPassword, passwordSchema } from "../modules/auth/password.js";
import { syncPermissions } from "../modules/roles/sync.js";

// Credentials come from the environment only; nothing is stored in the repository.
const input = z
  .object({
    SUPERADMIN_LOGIN_ID: z.string().regex(/^[A-Za-z0-9._-]{4,64}$/),
    SUPERADMIN_NAME: z.string().min(2).max(120),
    SUPERADMIN_PASSWORD: passwordSchema,
  })
  .safeParse(process.env);

if (!input.success) {
  console.error("Set SUPERADMIN_LOGIN_ID, SUPERADMIN_NAME and SUPERADMIN_PASSWORD (12+ characters, mixed case, number, symbol).");
  console.error(input.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
  process.exit(1);
}

await syncPermissions();
if (await prisma.administrator.findFirst({ where: { isSuperAdmin: true } })) {
  console.log("A Super Administrator already exists. Nothing was changed.");
} else {
  const { SUPERADMIN_LOGIN_ID: loginId, SUPERADMIN_NAME: name, SUPERADMIN_PASSWORD: password } = input.data;
  const admin = await prisma.administrator.create({
    data: { loginId, name, isSuperAdmin: true, mustChangePassword: true, passwordHash: await hashPassword(password) },
  });
  await audit(null, { action: "SUPERADMIN_BOOTSTRAPPED", module: "administrators", recordId: admin.id, summary: `Initial Super Administrator ${loginId} created` });
  console.log(`Super Administrator "${loginId}" created. They must change the password at first sign-in.`);
}
await prisma.$disconnect();
