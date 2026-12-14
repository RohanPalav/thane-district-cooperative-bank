import { randomUUID } from "node:crypto";
import path from "node:path";
import type { Response } from "express";
import { fileTypeFromBuffer } from "file-type";
import { sha256 } from "../../lib/crypto.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { storage } from "./storage.js";

const allowed: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};
// Script and auto-run entries have no place in a bank's published forms.
const ACTIVE_PDF = /\/(JavaScript|JS|Launch|EmbeddedFile)[\s/<(\[]/;

export const safeName = (name: string) =>
  path.basename(name.replaceAll("\\", "/")).replace(/[^\p{L}\p{M}\p{N}._ -]+/gu, "_").slice(-200) || "file";

/** Accepts a file only when its extension and its actual contents agree on an allowed type. */
export async function inspect(originalName: string, content: Buffer) {
  const detected = await fileTypeFromBuffer(content);
  const extension = path.extname(originalName).toLowerCase();
  if (!detected || !allowed[detected.mime]?.includes(extension)) {
    throw badRequest("Only PDF, JPG, PNG and WEBP files can be uploaded, and the file name must match its contents.");
  }
  if (detected.mime === "application/pdf" && ACTIVE_PDF.test(content.toString("latin1"))) {
    throw badRequest("This PDF contains scripts or embedded files and cannot be uploaded. Save it as a plain PDF and try again.");
  }
  return { mimeType: detected.mime, extension };
}

export async function saveFile(originalName: string, content: Buffer, mimeType: string, extension: string, uploadedById: number | null) {
  const id = randomUUID();
  // The stored name is generated; the visitor-supplied name is only ever metadata.
  const storageKey = `${id.slice(0, 2)}/${id}${extension}`;
  await storage.put(storageKey, content);
  return prisma.storedFile.create({
    data: { id, originalName: safeName(originalName), storageKey, mimeType, sizeBytes: content.length, sha256: sha256(content), uploadedById },
    select: { id: true, originalName: true, mimeType: true, sizeBytes: true },
  });
}

export async function sendFile(res: Response, id: string, cacheControl: string) {
  const file = await prisma.storedFile.findUnique({ where: { id } });
  if (!file || !(await storage.exists(file.storageKey))) throw notFound("File");
  const ascii = file.originalName.replace(/[^\x20-\x7e]|"/g, "_");
  res.set({
    "Content-Type": file.mimeType,
    "Content-Length": String(file.sizeBytes),
    "Content-Disposition": `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": cacheControl,
    "Cross-Origin-Resource-Policy": "same-site",
  });
  res.removeHeader("Content-Security-Policy");
  res.removeHeader("X-Frame-Options");
  res.set("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'");
  const stream = storage.read(file.storageKey);
  stream.on("error", () => res.destroy());
  stream.pipe(res);
}
