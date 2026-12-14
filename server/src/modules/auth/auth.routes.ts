import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { audit } from "../../lib/audit.js";
import { parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { cookieOptions, requireSession, SESSION_COOKIE } from "../../middleware/auth.js";
import { limiter } from "../../middleware/security.js";
import { completeLogin, startLogin } from "./auth.service.js";
import { createCaptcha } from "./captcha.js";

export const authRouter = Router();

const loginSchema = z.object({
  loginId: z.string().trim().min(1, "Enter your login ID.").max(64),
  password: z.string().min(1, "Enter your password.").max(128),
  captchaId: z.uuid("Reload the CAPTCHA."),
  captcha: z.string().trim().regex(/^\d{6}$/, "Enter the 6 digits shown."),
});

authRouter.get("/captcha", limiter(60, 10), async (_req, res) => {
  const { captchaId, image, answer } = await createCaptcha();
  res.set("Cache-Control", "no-store");
  // The answer is exposed to automated tests only.
  res.json({ data: { captchaId, image, ...(env.NODE_ENV === "test" ? { answer } : {}) } });
});

authRouter.post("/login", limiter(20, 10), async (req, res) => {
  res.json({ data: await startLogin(req, parse(loginSchema, req.body)) });
});

authRouter.post("/verify-otp", limiter(20, 10), async (req, res) => {
  const input = parse(z.object({ challengeId: z.uuid(), otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP.") }), req.body);
  res.json({ data: { csrfToken: await completeLogin(req, res, input.challengeId, input.otp) } });
});

authRouter.get("/me", requireSession, async (req, res) => {
  const { admin, permissions, csrfToken } = req.auth!;
  const roles = await prisma.adminRole.findMany({ where: { adminId: admin.id }, include: { role: true } });
  res.set("Cache-Control", "no-store");
  res.json({ data: { admin, permissions: [...permissions], roles: roles.map((r) => r.role.name), csrfToken } });
});

/** Sent as an administrator's tab closes. Coming back within the grace period cancels it. */
authRouter.post("/tab-closing", requireSession, async (req, res) => {
  const expiresAt = new Date(Date.now() + env.SESSION_CLOSE_GRACE_MINUTES * 60_000);
  await prisma.session.update({ where: { id: req.auth!.sessionId }, data: { expiresAt } });
  res.status(204).end();
});

authRouter.post("/logout", requireSession, async (req, res) => {
  await prisma.session.update({ where: { id: req.auth!.sessionId }, data: { revokedAt: new Date() } });
  await audit(req, { action: "LOGOUT", module: "auth", recordId: req.auth!.admin.id, summary: "Signed out" });
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
});
