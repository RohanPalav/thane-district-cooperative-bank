import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import { prisma, type Db } from "./prisma.js";

const SENSITIVE = /password|otp|token|secret|hash|captcha|cookie|csrf|accountNumber|customerNumber/i;

/** Removes secrets before anything is written to the audit trail. */
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) ? "[redacted]" : redact(v)]),
    );
  }
  return value;
}

export interface AuditInput {
  action: string;
  module: string;
  summary: string;
  recordId?: string | number | null;
  before?: unknown;
  after?: unknown;
  context?: unknown;
  actor?: { id: number | null; name: string };
}

const json = (v: unknown) => (v === undefined || v === null ? undefined : (redact(v) as Prisma.InputJsonValue));

export async function audit(req: Request | null, input: AuditInput, db: Db = prisma) {
  const actor = input.actor ?? (req?.auth ? { id: req.auth.admin.id, name: `${req.auth.admin.name} (${req.auth.admin.loginId})` } : { id: null, name: "System" });
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      actorName: actor.name.slice(0, 120),
      action: input.action,
      module: input.module,
      recordId: input.recordId == null ? null : String(input.recordId),
      summary: input.summary.slice(0, 500),
      before: json(input.before),
      after: json(input.after),
      context: json(input.context),
      ip: req?.ip?.slice(0, 64),
      userAgent: req?.get("user-agent")?.slice(0, 255),
    },
  });
}
