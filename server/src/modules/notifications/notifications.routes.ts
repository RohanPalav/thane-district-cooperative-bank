import { Router, type Request } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { notFound } from "../../lib/errors.js";
import { idParam, pageQuery, paged, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

/** Permission scoping is applied to every query, so ids cannot be guessed to read others. */
async function visible(req: Request): Promise<Prisma.NotificationWhereInput> {
  const me = await prisma.administrator.findUniqueOrThrow({ where: { id: req.auth!.admin.id }, select: { createdAt: true } });
  return {
    createdAt: { gte: me.createdAt },
    OR: [{ targetAdminId: req.auth!.admin.id }, { targetAdminId: null, requiredPermission: { in: [...req.auth!.permissions] } }],
    // The Super Administrator receives everything; other administrators hear about enquiries only.
    ...(req.auth!.admin.isSuperAdmin ? {} : { type: "ENQUIRY" }),
  };
}

const unreadBy = (adminId: number): Prisma.NotificationWhereInput => ({ reads: { none: { adminId } } });

const present = ({ reads, requiredPermission: _p, targetAdminId: _t, ...n }: Prisma.NotificationGetPayload<{ include: { reads: true } }>) => ({
  ...n,
  isRead: reads.length > 0,
});

notificationsRouter.get("/", async (req, res) => {
  const q = parse(pageQuery.extend({ filter: z.enum(["all", "unread"]).default("all"), type: z.string().max(40).default("") }), req.query);
  const me = req.auth!.admin.id;
  const where: Prisma.NotificationWhereInput = { AND: [await visible(req), q.filter === "unread" ? unreadBy(me) : {}, q.type ? { type: q.type } : {}] };
  const [rows, total] = await Promise.all([
    prisma.notification.findMany({ where, include: { reads: { where: { adminId: me } } }, orderBy: { id: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.notification.count({ where }),
  ]);
  res.json(paged(rows.map(present), total, q.page, q.pageSize));
});

notificationsRouter.get("/unread-count", async (req, res) => {
  const count = await prisma.notification.count({ where: { AND: [await visible(req), unreadBy(req.auth!.admin.id)] } });
  res.json({ data: { count } });
});

notificationsRouter.post("/read-all", async (req, res) => {
  const adminId = req.auth!.admin.id;
  const rows = await prisma.notification.findMany({ where: { AND: [await visible(req), unreadBy(adminId)] }, select: { id: true } });
  await prisma.notificationRead.createMany({ data: rows.map((r) => ({ notificationId: r.id, adminId })), skipDuplicates: true });
  res.status(204).end();
});

async function findVisible(req: Request) {
  const row = await prisma.notification.findFirst({
    where: { AND: [{ id: idParam(req.params.id) }, await visible(req)] },
    include: { reads: { where: { adminId: req.auth!.admin.id } } },
  });
  if (!row) throw notFound("Notification");
  return row;
}

notificationsRouter.get("/:id", async (req, res) => {
  res.json({ data: present(await findVisible(req)) });
});

notificationsRouter.post("/:id/read", async (req, res) => {
  const row = await findVisible(req);
  await prisma.notificationRead.createMany({ data: [{ notificationId: row.id, adminId: req.auth!.admin.id }], skipDuplicates: true });
  res.status(204).end();
});
