import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { errorHandler } from "./middleware/errors.js";
import { checkOrigin, limiter } from "./middleware/security.js";
import { adminsRouter } from "./modules/admins/admins.routes.js";
import { auditRouter } from "./modules/audit/audit.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { contentRouter } from "./modules/content/content.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { enquiriesRouter } from "./modules/enquiries/enquiries.routes.js";
import { filesRouter } from "./modules/files/files.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { profileRouter } from "./modules/profile/profile.routes.js";
import { publicRouter } from "./modules/public/public.routes.js";
import { rolesRouter } from "./modules/roles/roles.routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(helmet());
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());
  app.use(checkOrigin);

  app.get("/api/v1/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ data: { status: "ok" } });
    } catch {
      res.status(503).json({ error: { code: "UNAVAILABLE", message: "Database is unavailable." } });
    }
  });

  app.use("/api/v1/public", limiter(600, 5), publicRouter);
  // Administrative responses must never be cached by browsers or proxies.
  app.use("/api/v1", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/profile", profileRouter);
  app.use("/api/v1/admin/administrators", adminsRouter);
  app.use("/api/v1/admin/roles", rolesRouter);
  app.use("/api/v1/content", contentRouter);
  app.use("/api/v1/files", filesRouter);
  app.use("/api/v1/enquiries", enquiriesRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/audit-logs", auditRouter);
  app.use("/api/v1/dashboard", dashboardRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Not found." } });
  });
  app.use(errorHandler);
  return app;
}
