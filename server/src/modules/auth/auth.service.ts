import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { env } from "../../config/env.js";
import { audit } from "../../lib/audit.js";
import { hmac, randomToken, safeEqual, sha256 } from "../../lib/crypto.js";
import { AppError } from "../../lib/errors.js";
import { notify } from "../../lib/notify.js";
import { prisma } from "../../lib/prisma.js";
import { cookieOptions, SESSION_COOKIE, sessionExpiry } from "../../middleware/auth.js";
import { consumeCaptcha } from "./captcha.js";
import { otpProvider } from "./otp.js";
import { hashPassword, verifyPassword } from "./password.js";

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;
const OTP_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;

// One message for unknown ID, wrong password, inactive and locked, so accounts cannot be discovered.
const invalid = () =>
  new AppError(401, "INVALID_CREDENTIALS", "Invalid login ID or password, or the account is temporarily locked.");

let dummyHash: Promise<string> | undefined;

export async function startLogin(req: Request, input: { loginId: string; password: string; captchaId: string; captcha: string }) {
  if (!(await consumeCaptcha(input.captchaId, input.captcha))) {
    throw new AppError(400, "CAPTCHA_FAILED", "The CAPTCHA was incorrect or has expired.");
  }
  const admin = await prisma.administrator.findUnique({ where: { loginId: input.loginId } });
  dummyHash ??= hashPassword(randomToken());
  const passwordOk = await verifyPassword(admin?.passwordHash ?? (await dummyHash), input.password);
  const locked = !!admin?.lockedUntil && admin.lockedUntil > new Date();

  if (!admin || !admin.isActive || locked || !passwordOk) {
    await audit(req, {
      action: "LOGIN_FAILED",
      module: "auth",
      recordId: admin?.id,
      summary: `Failed sign-in for "${input.loginId.slice(0, 64)}"`,
      actor: { id: admin?.id ?? null, name: admin ? `${admin.name} (${admin.loginId})` : "Unknown" },
      context: { reason: !admin ? "unknown login ID" : !admin.isActive ? "inactive account" : locked ? "account locked" : "wrong password" },
    });
    if (admin && admin.isActive && !locked && !passwordOk) {
      const updated = await prisma.administrator.update({ where: { id: admin.id }, data: { failedLoginCount: { increment: 1 } } });
      if (updated.failedLoginCount >= MAX_FAILED_LOGINS) {
        await prisma.administrator.update({
          where: { id: admin.id },
          data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) },
        });
        await audit(req, { action: "ACCOUNT_LOCKED", module: "auth", recordId: admin.id, summary: `Account ${admin.loginId} locked for ${LOCK_MINUTES} minutes` });
        await notify({ type: "SECURITY", title: "Administrator account locked", body: `${admin.name} (${admin.loginId}) was locked after repeated failed sign-ins.`, link: "/admin/administrators", requiredPermission: "admins.manage" });
      }
    }
    throw invalid();
  }

  const id = randomUUID();
  const otp = await otpProvider.issue(admin);
  await prisma.loginChallenge.deleteMany({ where: { OR: [{ adminId: admin.id }, { expiresAt: { lt: new Date() } }] } });
  await prisma.loginChallenge.create({
    data: { id, adminId: admin.id, otpHash: hmac(`${id}:${otp}`), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });
  return { challengeId: id };
}

export async function createSession(req: Request, res: Response, adminId: number) {
  const token = randomToken();
  const csrfToken = randomToken();
  await prisma.session.create({
    data: {
      adminId,
      tokenHash: sha256(token),
      csrfToken,
      ip: req.ip?.slice(0, 64),
      userAgent: req.get("user-agent")?.slice(0, 255),
      expiresAt: sessionExpiry(),
    },
  });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: 400 * 86_400_000 });
  return csrfToken;
}

export async function completeLogin(req: Request, res: Response, challengeId: string, otp: string) {
  const expired = () => new AppError(401, "CHALLENGE_EXPIRED", "This sign-in attempt has expired. Please start again.");
  // Count the attempt first so parallel guesses cannot exceed the limit.
  const { count } = await prisma.loginChallenge.updateMany({
    where: { id: challengeId, usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: MAX_OTP_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (count !== 1) throw expired();
  const challenge = await prisma.loginChallenge.findUniqueOrThrow({ where: { id: challengeId }, include: { admin: true } });
  const { admin } = challenge;
  const actor = { id: admin.id, name: `${admin.name} (${admin.loginId})` };
  if (!safeEqual(challenge.otpHash, hmac(`${challengeId}:${otp}`))) {
    await audit(req, { action: "OTP_FAILED", module: "auth", recordId: admin.id, summary: "Incorrect OTP entered", actor });
    throw new AppError(401, "OTP_INCORRECT", "The OTP is incorrect.");
  }
  const used = await prisma.loginChallenge.updateMany({ where: { id: challengeId, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count !== 1 || !admin.isActive) throw expired();
  await prisma.administrator.update({ where: { id: admin.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  const csrfToken = await createSession(req, res, admin.id);
  await audit(req, { action: "LOGIN", module: "auth", recordId: admin.id, summary: "Signed in", actor });
  return csrfToken;
}

export const revokeSessions = (adminId: number) =>
  prisma.session.updateMany({ where: { adminId, revokedAt: null }, data: { revokedAt: new Date() } });
