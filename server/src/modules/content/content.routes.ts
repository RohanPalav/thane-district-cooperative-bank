import { Router } from "express";
import { z } from "zod";
import { Prisma, VersionStatus } from "@prisma/client";
import { forbidden, notFound } from "../../lib/errors.js";
import { idParam, pageQuery, paged, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import * as service from "./content.service.js";
import { contentTypes } from "./types.js";

export const contentRouter = Router();
contentRouter.use(requireAuth);

const submit = z.boolean().default(false);
const statuses = Object.values(VersionStatus);

/** Only the categories this administrator may work with. */
contentRouter.get("/types", (req, res) => {
  res.json({
    data: contentTypes
      .filter((t) => service.canView(req, t.type))
      .map((t) => ({ ...t, canEdit: service.canEdit(req, t.type), canApprove: service.canApprove(req, t.type) })),
  });
});

contentRouter.get("/types/:type/items", async (req, res) => {
  const type = service.typeOr404(String(req.params.type));
  if (!service.canView(req, type.type)) throw forbidden();
  const q = parse(pageQuery.extend({ q: z.string().trim().max(100).default(""), state: z.enum(["current", "archived", "all"]).default("current") }), req.query);
  const where: Prisma.ContentItemWhereInput = {
    type: type.type,
    ...(q.q ? { OR: [{ title: { contains: q.q } }, { key: { contains: q.q } }] } : {}),
    ...(q.state === "all" ? {} : { isArchived: q.state === "archived" }),
  };
  const [rows, total] = await Promise.all([
    prisma.contentItem.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: { versions: { orderBy: { versionNo: "desc" }, take: 1, select: { id: true, status: true, versionNo: true } } },
    }),
    prisma.contentItem.count({ where }),
  ]);
  const items = rows.map(({ versions, ...item }) => ({
    id: item.id,
    key: item.key,
    title: item.title,
    isArchived: item.isArchived,
    isPublished: !!item.publishedVersionId && !item.isArchived,
    updatedAt: item.updatedAt,
    latest: versions[0] ?? null,
  }));
  res.json(paged(items, total, q.page, q.pageSize));
});

/** Finds the managed item behind a fixed website slot or wording key. */
contentRouter.get("/types/:type/by-key", async (req, res) => {
  const type = service.typeOr404(String(req.params.type));
  if (!service.canView(req, type.type)) throw forbidden();
  const { key } = parse(z.object({ key: z.string().max(120) }), req.query);
  const item = await prisma.contentItem.findUnique({ where: { type_key: { type: type.type, key } }, select: { id: true } });
  res.json({ data: item });
});

contentRouter.post("/types/:type/items", async (req, res) => {
  const input = parse(z.strictObject({ data: z.record(z.string(), z.unknown()), submit, key: z.string().max(120).optional() }), req.body);
  res.status(201).json({ data: await service.createItem(req, String(req.params.type), input) });
});

contentRouter.get("/items/:id", async (req, res) => {
  const item = await prisma.contentItem.findUnique({
    where: { id: idParam(req.params.id) },
    include: { versions: { orderBy: { versionNo: "desc" }, include: { files: { include: { file: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true } } } } } } },
  });
  if (!item) throw notFound("Content");
  if (!service.canView(req, item.type)) throw forbidden();
  res.json({
    data: {
      ...item,
      versions: item.versions.map(({ files, ...v }) => ({ ...v, files: files.map((f) => f.file) })),
    },
  });
});

contentRouter.post("/items/:id/versions", async (req, res) => {
  const input = parse(z.strictObject({ operation: z.enum(["UPDATE", "ARCHIVE"]), data: z.record(z.string(), z.unknown()).optional(), submit }), req.body);
  res.status(201).json({ data: await service.changeItem(req, idParam(req.params.id), input) });
});

/** Change history across categories, and the approval queue (status=PENDING or APPROVED). */
contentRouter.get("/versions", async (req, res) => {
  const q = parse(pageQuery.extend({ status: z.enum(["", ...statuses]).default(""), type: z.string().max(40).default("") }), req.query);
  const types = service.viewableTypes(req);
  const where: Prisma.ContentVersionWhereInput = {
    item: { type: { in: q.type ? types.filter((t) => t === q.type) : types } },
    ...(q.status ? { status: q.status as VersionStatus } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.contentVersion.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: { item: { select: { id: true, type: true, title: true } } },
    }),
    prisma.contentVersion.count({ where }),
  ]);
  res.json(paged(rows.map(({ data: _d, ...v }) => v), total, q.page, q.pageSize));
});

contentRouter.put("/versions/:id", async (req, res) => {
  const input = parse(z.strictObject({ data: z.record(z.string(), z.unknown()), submit }), req.body);
  res.json({ data: await service.updateDraft(req, idParam(req.params.id), input) });
});

const noteSchema = z.object({ note: z.string().trim().max(1000).default(""), publish: z.boolean().default(false) });

for (const action of ["submit", "withdraw", "approve", "reject", "publish"] as const) {
  contentRouter.post(`/versions/:id/${action}`, async (req, res) => {
    const { note, publish } = parse(noteSchema, req.body);
    res.json({ data: await service.transition(req, idParam(req.params.id), action, note, publish) });
  });
}

contentRouter.post("/versions/:id/restore", async (req, res) => {
  res.status(201).json({ data: await service.restoreVersion(req, idParam(req.params.id)) });
});
