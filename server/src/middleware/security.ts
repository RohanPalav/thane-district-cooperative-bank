import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { allowedOrigins, env } from "../config/env.js";
import { forbidden } from "../lib/errors.js";

/** Rejects state-changing requests sent by pages on other origins. */
export function checkOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get("origin");
  if (origin && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {
      throw forbidden("Request origin is not allowed.");
    }
    if (host !== req.get("host") && !allowedOrigins.includes(origin)) {
      throw forbidden("Request origin is not allowed.");
    }
  }
  next();
}

export const limiter = (limit: number, windowMinutes: number) =>
  rateLimit({
    windowMs: windowMinutes * 60_000,
    limit: env.NODE_ENV === "test" ? 10_000 : limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: "RATE_LIMITED", message: "Too many attempts. Please wait a few minutes and try again." } });
    },
  });
