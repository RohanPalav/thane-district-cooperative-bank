import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { istDay } from "../../lib/dates.js";
import { parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { viewableTypes } from "../content/content.service.js";
import { contentType } from "../content/types.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

type DayRow = { day: string; count: bigint };

/** Every day in the range, including days with nothing, in IST. */
function series(days: number, rows: DayRow[]) {
  const counts = new Map(rows.map((r) => [r.day, Number(r.count)]));
  return Array.from({ length: days }, (_, i) => {
    const date = istDay(new Date(Date.now() - (days - 1 - i) * 86_400_000));
    return { date, count: counts.get(date) ?? 0 };
  });
}

const dayExpr = (column: string) => Prisma.raw(`DATE_FORMAT(DATE_ADD(${column}, INTERVAL 330 MINUTE), '%Y-%m-%d')`);

dashboardRouter.get("/", async (req, res) => {
  const { days } = parse(z.object({ days: z.coerce.number().int().min(7).max(365).default(30) }), req.query);
  const since = new Date(`${istDay(new Date(Date.now() - (days - 1) * 86_400_000))}T00:00:00+05:30`);
  const can = (...codes: string[]) => codes.some((c) => req.auth!.permissions.has(c));
  const types = viewableTypes(req);
  const result: Record<string, unknown> = {};

  if (can("enquiries.view", "enquiries.manage")) {
    const [byStatus, trend] = await Promise.all([
      prisma.enquiry.groupBy({ by: ["status"], _count: true }),
      prisma.$queryRaw<DayRow[]>`SELECT ${dayExpr("createdAt")} AS day, COUNT(*) AS count FROM Enquiry WHERE createdAt >= ${since} GROUP BY day`,
    ]);
    const count = (s: string) => byStatus.find((r) => r.status === s)?._count ?? 0;
    result.enquiries = {
      total: byStatus.reduce((sum, r) => sum + r._count, 0),
      new: count("NEW"),
      inProgress: count("REVIEWED") + count("IN_PROGRESS"),
      resolved: count("RESOLVED") + count("CLOSED"),
      trend: series(days, trend),
    };
  }

  if (can("admins.view", "admins.manage")) {
    const [total, active] = await Promise.all([prisma.administrator.count(), prisma.administrator.count({ where: { isActive: true } })]);
    result.administrators = { total, active };
  }

  if (types.length) {
    const inTypes = { item: { type: { in: types } } };
    const [pending, approved, drafts, published, distribution, recent, trend] = await Promise.all([
      prisma.contentVersion.count({ where: { status: "PENDING", ...inTypes } }),
      prisma.contentVersion.count({ where: { status: "APPROVED", ...inTypes } }),
      prisma.contentVersion.count({ where: { status: "DRAFT", ...inTypes } }),
      prisma.contentItem.count({ where: { type: { in: types }, publishedVersionId: { not: null }, isArchived: false } }),
      prisma.contentItem.groupBy({ by: ["type"], where: { type: { in: types }, publishedVersionId: { not: null }, isArchived: false }, _count: true }),
      prisma.contentVersion.findMany({
        // Changes made through the panel; the initial import has no publisher.
        where: { publishedById: { not: null }, ...inTypes },
        orderBy: { publishedAt: "desc" },
        take: 6,
        select: { id: true, itemId: true, publishedAt: true, publishedName: true, operation: true, item: { select: { title: true, type: true } } },
      }),
      prisma.$queryRaw<DayRow[]>`SELECT ${dayExpr("v.publishedAt")} AS day, COUNT(*) AS count FROM ContentVersion v JOIN ContentItem i ON i.id = v.itemId WHERE v.publishedById IS NOT NULL AND v.publishedAt >= ${since} AND i.type IN (${Prisma.join(types)}) GROUP BY day`,
    ]);
    const label = (t: string) => contentType(t)?.label ?? t;
    result.content = {
      pending,
      approved,
      drafts,
      published,
      distribution: distribution.map((d) => ({ label: label(d.type), count: d._count })).sort((a, b) => b.count - a.count),
      recent: recent.map((r) => ({ id: r.id, itemId: r.itemId, title: r.item.title, category: label(r.item.type), by: r.publishedName, at: r.publishedAt, operation: r.operation })),
      trend: series(days, trend),
    };
  }

  if (can("audit.view")) {
    const [recent, trend] = await Promise.all([
      prisma.auditLog.findMany({ orderBy: { id: "desc" }, take: 8, select: { id: true, summary: true, actorName: true, createdAt: true } }),
      prisma.$queryRaw<DayRow[]>`SELECT ${dayExpr("createdAt")} AS day, COUNT(*) AS count FROM AuditLog WHERE actorId IS NOT NULL AND createdAt >= ${since} GROUP BY day`,
    ]);
    result.activity = { recent, trend: series(days, trend) };
  }

  res.json({ data: result });
});
