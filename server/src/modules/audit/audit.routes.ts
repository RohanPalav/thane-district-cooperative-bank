import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { dayRange } from "../../lib/dates.js";
import { notFound } from "../../lib/errors.js";
import { idParam, pageQuery, paged, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requirePermission } from "../../middleware/auth.js";

// Read only by design: this router defines no create, update or delete route.
export const auditRouter = Router();
auditRouter.use(requireAuth, requirePermission("audit.view"));

const date = z.union([z.iso.date(), z.literal("")]).default("");
const query = pageQuery.extend({
  q: z.string().trim().max(100).default(""),
  module: z.string().max(40).default(""),
  action: z.string().max(60).default(""),
  from: date,
  to: date,
  sort: z.enum(["createdAt", "actorName", "action", "module"]).default("createdAt"),
  direction: z.enum(["asc", "desc"]).default("desc"),
});

auditRouter.get("/", async (req, res) => {
  const q = parse(query, req.query);
  const where: Prisma.AuditLogWhereInput = {
    ...(q.q ? { OR: [{ summary: { contains: q.q } }, { actorName: { contains: q.q } }, { recordId: q.q }, { ip: { contains: q.q } }] } : {}),
    ...(q.module ? { module: q.module } : {}),
    ...(q.action ? { action: q.action } : {}),
    ...(q.from || q.to ? { createdAt: dayRange(q.from, q.to) } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: [{ [q.sort]: q.direction }, { id: q.direction }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      select: { id: true, createdAt: true, actorName: true, action: true, module: true, recordId: true, summary: true, ip: true },
    }),
    prisma.auditLog.count({ where }),
  ]);
  res.json(paged(rows, total, q.page, q.pageSize));
});

auditRouter.get("/filters", async (_req, res) => {
  const [modules, actions] = await Promise.all([
    prisma.auditLog.groupBy({ by: ["module"], orderBy: { module: "asc" } }),
    prisma.auditLog.groupBy({ by: ["action"], orderBy: { action: "asc" } }),
  ]);
  res.json({ data: { modules: modules.map((m) => m.module), actions: actions.map((a) => a.action) } });
});

auditRouter.get("/:id", async (req, res) => {
  const row = await prisma.auditLog.findUnique({ where: { id: idParam(req.params.id) } });
  if (!row) throw notFound("Audit record");
  res.json({ data: row });
});
