import type { CookieOptions, NextFunction, Request, Response } from "express";
import { env, isProduction } from "../config/env.js";
import { safeEqual, sha256 } from "../lib/crypto.js";
import { AppError, forbidden, unauthorized } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { effectivePermissions } from "../modules/roles/permissions.js";

export const SESSION_COOKIE = isProduction ? "__Host-tdcc_session" : "tdcc_session";

export const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: isProduction || env.NODE_ENV === "demo",
  path: "/",
};

/** How long a session lasts from the latest request, unless its tab is closed. */
export const sessionExpiry = () => new Date(Date.now() + env.SESSION_ABANDONED_DAYS * 86_400_000);

export interface AuthContext {
  sessionId: number;
  csrfToken: string;
  admin: {
    id: number;
    loginId: string;
    name: string;
    isSuperAdmin: boolean;
    mustChangePassword: boolean;
  };
  permissions: Set<string>;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function loadSession(req: Request) {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || !token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { admin: { include: { roles: { include: { role: { include: { permissions: true } } } } } } },
  });
  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now() || !session.admin.isActive) {
    return null;
  }
  return session;
}

async function authenticate(req: Request) {
  const session = await loadSession(req);
  if (!session) throw unauthorized("Your session has ended. Please sign in again.");
  // Any request from an open tab, including its regular check-in, keeps the session
  // and cancels the countdown started when a tab was closed. Written at most once a minute.
  if (sessionExpiry().getTime() - session.expiresAt.getTime() > 60_000) {
    await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date(), expiresAt: sessionExpiry() } });
  }
  const { admin } = session;
  req.auth = {
    sessionId: session.id,
    csrfToken: session.csrfToken,
    admin: {
      id: admin.id,
      loginId: admin.loginId,
      name: admin.name,
      isSuperAdmin: admin.isSuperAdmin,
      mustChangePassword: admin.mustChangePassword,
    },
    permissions: effectivePermissions(
      admin.isSuperAdmin,
      admin.roles.flatMap((r) => r.role.permissions.map((p) => p.permissionCode)),
    ),
  };
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const header = req.get("x-csrf-token") ?? "";
    if (!safeEqual(header, session.csrfToken)) {
      throw new AppError(403, "CSRF_FAILED", "Security check failed. Refresh the page and try again.");
    }
  }
}

/** Session and CSRF only. Used by routes that must work before a forced password change. */
export async function requireSession(req: Request, _res: Response, next: NextFunction) {
  await authenticate(req);
  next();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  await authenticate(req);
  if (req.auth!.admin.mustChangePassword) {
    throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Change your temporary password to continue.");
  }
  next();
}

/** Passes when the administrator holds at least one of the permissions. */
export const requirePermission =
  (...codes: string[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!codes.some((c) => req.auth?.permissions.has(c))) throw forbidden();
    next();
  };
