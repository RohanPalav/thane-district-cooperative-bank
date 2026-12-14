import { z } from "zod";
import "../config/env.js";
import { audit } from "../lib/audit.js";
import { prisma } from "../lib/prisma.js";
import { hashPassword, passwordSchema } from "../modules/auth/password.js";

// Recovery for someone with server access, for example when the only Super Administrator forgets the password.
const input = z
  .object({ SUPERADMIN_LOGIN_ID: z.string().min(1), SUPERADMIN_PASSWORD: passwordSchema })
  .safeParse(process.env);

if (!input.success) {
  console.error("Set SUPERADMIN_LOGIN_ID and SUPERADMIN_PASSWORD (12+ characters, mixed case, number, symbol) in server/.env.");
  console.error(input.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
  process.exit(1);
}

const { SUPERADMIN_LOGIN_ID: loginId, SUPERADMIN_PASSWORD: password } = input.data;
const admin = await prisma.administrator.findUnique({ where: { loginId } });
if (!admin?.isSuperAdmin) {
  console.error(`No Super Administrator has the login ID "${loginId}".`);
  process.exit(1);
}
await prisma.administrator.update({
  where: { id: admin.id },
  data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLoginCount: 0, lockedUntil: null },
});
await prisma.session.deleteMany({ where: { adminId: admin.id } });
await audit(null, { action: "PASSWORD_RESET", module: "administrators", recordId: admin.id, summary: `Password of Super Administrator ${loginId} reset from the server console` });
console.log(`Password reset for "${loginId}". Sign in with it, then choose a new one.`);
await prisma.$disconnect();
