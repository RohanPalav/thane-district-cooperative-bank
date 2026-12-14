import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { env } from "../../config/env.js";
import { audit } from "../../lib/audit.js";
import { badRequest, forbidden, notFound } from "../../lib/errors.js";
import { parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { limiter } from "../../middleware/security.js";
import { canView } from "../content/content.service.js";
import { inspect, saveFile, sendFile } from "./files.service.js";

export const filesRouter = Router();
filesRouter.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 0 } });

const mayUpload = (permissions: Set<string>) => [...permissions].some((p) => p.startsWith("content.") && p.endsWith(".edit"));

filesRouter.post(
  "/",
  limiter(60, 10),
  (req, _res, next) => {
    if (!mayUpload(req.auth!.permissions)) throw forbidden();
    next();
  },
  upload.single("file"),
  async (req, res) => {
    if (!req.file) throw badRequest("Choose a file to upload.");
    // Multer reads names as latin1; restore UTF-8 so Marathi file names survive.
    const name = Buffer.from(req.file.originalname, "latin1").toString("utf8");
    const { mimeType, extension } = await inspect(name, req.file.buffer);
    const file = await saveFile(name, req.file.buffer, mimeType, extension, req.auth!.admin.id);
    await audit(req, { action: "FILE_UPLOADED", module: "files", recordId: file.id, summary: `Uploaded ${file.originalName}`, after: file });
    res.status(201).json({ data: file });
  },
);

/** Preview for administrators, including files that are not yet published. */
filesRouter.get("/:id", async (req, res) => {
  const id = parse(z.uuid(), req.params.id);
  const file = await prisma.storedFile.findUnique({ where: { id }, include: { versions: { include: { version: { include: { item: true } } } } } });
  if (!file) throw notFound("File");
  if (file.uploadedById !== req.auth!.admin.id && !file.versions.some((v) => canView(req, v.version.item.type))) throw forbidden();
  await sendFile(res, id, "private, no-store");
});
