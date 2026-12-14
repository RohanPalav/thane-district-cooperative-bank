import { Router } from "express";
import { z } from "zod";
import { audit } from "../../lib/audit.js";
import { AppError, badRequest } from "../../lib/errors.js";
import { parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireSession } from "../../middleware/auth.js";
import { limiter } from "../../middleware/security.js";
import { createSession, revokeSessions } from "../auth/auth.service.js";
import { hashPassword, passwordSchema, verifyPassword } from "../auth/password.js";
import { contactFields } from "../admins/admins.service.js";

export const profileRouter = Router();
profileRouter.use(requireSession);

const invalidField = (field: string, message: string) => badRequest("Please correct the highlighted fields.", { [field]: message });

async function profile(adminId: number) {
  const a = await prisma.administrator.findUniqueOrThrow({ where: { id: adminId }, include: { roles: { include: { role: true } } } });
  return {
    id: a.id,
    loginId: a.loginId,
    name: a.name,
    email: a.email,
    mobile: a.mobile,
    designation: a.designation,
    isSuperAdmin: a.isSuperAdmin,
    isActive: a.isActive,
    roles: a.roles.map((r) => r.role.name),
    createdAt: a.createdAt,
    lastLoginAt: a.lastLoginAt,
    passwordChangedAt: a.passwordChangedAt,
    mustChangePassword: a.mustChangePassword,
  };
}

profileRouter.get("/", async (req, res) => {
  res.json({ data: await profile(req.auth!.admin.id) });
});

// Only personal details; login ID, roles and status are managed by administrators with permission.
profileRouter.patch("/", async (req, res) => {
  const id = req.auth!.admin.id;
  const input = parse(z.strictObject({ name: contactFields.name, email: contactFields.email, mobile: contactFields.mobile }), req.body);
  const before = await prisma.administrator.findUniqueOrThrow({ where: { id }, select: { name: true, email: true, mobile: true } });
  await prisma.administrator.update({ where: { id }, data: input });
  await audit(req, { action: "PROFILE_UPDATED", module: "profile", recordId: id, summary: "Updated own profile", before, after: input });
  res.json({ data: await profile(id) });
});

profileRouter.post("/password", limiter(10, 15), async (req, res) => {
  const id = req.auth!.admin.id;
  const input = parse(
    z.object({ currentPassword: z.string().min(1, "Enter your current password.").max(128), newPassword: passwordSchema, confirmPassword: z.string() }),
    req.body,
  );
  if (input.newPassword !== input.confirmPassword) throw invalidField("confirmPassword", "Passwords do not match.");
  const admin = await prisma.administrator.findUniqueOrThrow({ where: { id } });
  if (admin.lockedUntil && admin.lockedUntil > new Date()) throw new AppError(429, "RATE_LIMITED", "Account temporarily locked. Try again later.");
  if (!(await verifyPassword(admin.passwordHash, input.currentPassword))) {
    await audit(req, { action: "PASSWORD_CHANGE_FAILED", module: "profile", recordId: id, summary: "Wrong current password" });
    throw invalidField("currentPassword", "Current password is incorrect.");
  }
  if (input.newPassword === input.currentPassword) throw invalidField("newPassword", "Choose a password you are not already using.");
  if (input.newPassword.toLowerCase().includes(admin.loginId.toLowerCase())) throw invalidField("newPassword", "The password must not contain your login ID.");
  await prisma.administrator.update({
    where: { id },
    data: { passwordHash: await hashPassword(input.newPassword), passwordChangedAt: new Date(), mustChangePassword: false },
  });
  // End every session, then issue a fresh one for this browser.
  await revokeSessions(id);
  const csrfToken = await createSession(req, res, id);
  await audit(req, { action: "PASSWORD_CHANGED", module: "profile", recordId: id, summary: "Changed own password" });
  res.json({ data: { csrfToken } });
});
