import { Router } from "express";
import { z } from "zod";
import type { Enquiry, Prisma } from "@prisma/client";
import { audit } from "../../lib/audit.js";
import { decrypt } from "../../lib/crypto.js";
import { dayRange } from "../../lib/dates.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { idParam, pageQuery, paged, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requirePermission } from "../../middleware/auth.js";

export const enquiriesRouter = Router();
enquiriesRouter.use(requireAuth, requirePermission("enquiries.view", "enquiries.manage"));

const statuses = ["NEW", "REVIEWED", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
const date = z.union([z.iso.date(), z.literal("")]).default("");

const present = <T extends Enquiry>({ customerNumberEnc, accountNumberEnc: _a, ip: _ip, ...e }: T) => ({ ...e, hasSensitive: !!customerNumberEnc });

enquiriesRouter.get("/", async (req, res) => {
  const q = parse(
    pageQuery.extend({
      q: z.string().trim().max(100).default(""),
      status: z.enum(["", ...statuses]).default(""),
      type: z.enum(["", "CALLBACK", "CONTACT", "SERVICE_REGISTRATION"]).default(""),
      from: date,
      to: date,
    }),
    req.query,
  );
  const where: Prisma.EnquiryWhereInput = {
    ...(q.q ? { OR: [{ name: { contains: q.q } }, { reference: { contains: q.q } }, { mobile: { contains: q.q } }, { email: { contains: q.q } }, { message: { contains: q.q } }] } : {}),
    ...(q.status ? { status: q.status } : {}),
    ...(q.type ? { type: q.type } : {}),
    ...(q.from || q.to ? { createdAt: dayRange(q.from, q.to) } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.enquiry.findMany({ where, orderBy: { id: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.enquiry.count({ where }),
  ]);
  res.json(paged(rows.map(present), total, q.page, q.pageSize));
});

async function find(id: number) {
  const row = await prisma.enquiry.findUnique({ where: { id }, include: { events: { orderBy: { id: "asc" } } } });
  if (!row) throw notFound("Enquiry");
  return row;
}

enquiriesRouter.get("/:id", async (req, res) => {
  res.json({ data: present(await find(idParam(req.params.id))) });
});

enquiriesRouter.patch("/:id", requirePermission("enquiries.manage"), async (req, res) => {
  const id = idParam(req.params.id);
  const input = parse(z.strictObject({ status: z.enum(statuses).optional(), note: z.string().trim().max(1000).default("") }), req.body);
  const before = await find(id);
  const status = input.status && input.status !== before.status ? input.status : undefined;
  if (!status && !input.note) throw badRequest("Choose a new status or add a note.");
  if (status === "NEW") throw badRequest("An enquiry cannot be returned to New.");
  await prisma.$transaction(async (tx) => {
    if (status) {
      const done = status === "RESOLVED" || status === "CLOSED";
      await tx.enquiry.update({ where: { id }, data: { status, resolvedAt: done ? (before.resolvedAt ?? new Date()) : null } });
    }
    await tx.enquiryEvent.create({
      data: { enquiryId: id, fromStatus: status ? before.status : null, toStatus: status ?? null, note: input.note || null, actorId: req.auth!.admin.id, actorName: req.auth!.admin.name },
    });
    await audit(req, { action: status ? "ENQUIRY_STATUS_CHANGED" : "ENQUIRY_NOTE_ADDED", module: "enquiries", recordId: id, summary: `Enquiry ${before.reference}${status ? `: ${before.status} to ${status}` : ": note added"}`, before: status ? { status: before.status } : undefined, after: status ? { status } : undefined }, tx);
  });
  res.json({ data: present(await find(id)) });
});

enquiriesRouter.post("/:id/reveal", requirePermission("enquiries.sensitive"), async (req, res) => {
  const row = await find(idParam(req.params.id));
  if (!row.customerNumberEnc || !row.accountNumberEnc) throw notFound("Account details");
  await audit(req, { action: "SENSITIVE_DATA_VIEWED", module: "enquiries", recordId: row.id, summary: `Viewed customer and account number of ${row.reference}` });
  res.set("Cache-Control", "no-store");
  res.json({ data: { customerNumber: decrypt(row.customerNumberEnc), accountNumber: decrypt(row.accountNumberEnc) } });
});
