import { Router } from "express";
import { z } from "zod";
import { istDay } from "../../lib/dates.js";
import { notFound } from "../../lib/errors.js";
import { parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { limiter } from "../../middleware/security.js";
import { contentType } from "../content/types.js";
import type { Data } from "../content/validate.js";
import { submissionSchema, submitEnquiry } from "../enquiries/enquiries.service.js";
import { sendFile } from "../files/files.service.js";

/** The only unauthenticated data routes. Everything returned here has been approved and published. */
export const publicRouter = Router();

export const publicFileUrl = (id: string) => `/api/v1/public/files/${id}`;

publicRouter.get("/content", async (_req, res) => {
  const items = await prisma.contentItem.findMany({
    where: { publishedVersionId: { not: null } },
    include: { publishedVersion: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  const today = istDay(new Date());
  // A category appears once anything in it has been published, so an emptied list stays empty
  // instead of the website falling back to its built-in copy.
  const content: Record<string, unknown[]> = {};
  for (const item of items) {
    const type = contentType(item.type);
    const version = item.publishedVersion;
    if (!type || !version || version.status !== "PUBLISHED") continue;
    content[item.type] ??= [];
    const data = { ...(version.data as Data) };
    if (item.isArchived || (data.startDate && String(data.startDate) > today) || (data.endDate && String(data.endDate) < today)) continue;
    for (const field of type.fields) {
      if ((field.kind === "image" || field.kind === "pdf") && typeof data[field.key] === "string") data[field.key] = publicFileUrl(data[field.key] as string);
    }
    content[item.type].push({ id: item.id, key: item.key, ...data });
  }
  res.set("Cache-Control", "no-cache");
  res.json({ data: content });
});

publicRouter.get("/files/:id", async (req, res) => {
  const id = parse(z.uuid(), req.params.id);
  const published = await prisma.contentVersionFile.findFirst({
    where: { fileId: id, version: { status: "PUBLISHED", publishedOf: { isArchived: false } } },
  });
  if (!published) throw notFound("File");
  await sendFile(res, id, "public, max-age=300");
});

publicRouter.post("/enquiries", limiter(8, 10), async (req, res) => {
  res.status(201).json({ data: await submitEnquiry(req, parse(submissionSchema, req.body)) });
});
