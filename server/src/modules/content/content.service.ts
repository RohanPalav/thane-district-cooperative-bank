import type { Request } from "express";
import { ContentOperation, Prisma, VersionStatus } from "@prisma/client";
import { audit } from "../../lib/audit.js";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js";
import { notify } from "../../lib/notify.js";
import { prisma } from "../../lib/prisma.js";
import { contentType, contentTypes, type ContentType } from "./types.js";
import { slugify, titleOf, validateData, type Data, type FileRef } from "./validate.js";

const OPEN: VersionStatus[] = ["DRAFT", "PENDING", "APPROVED"];
type Tx = Prisma.TransactionClient;

export const canEdit = (req: Request, type: string) => req.auth!.permissions.has(`content.${type}.edit`);
export const canApprove = (req: Request, type: string) => req.auth!.permissions.has(`content.${type}.approve`);
export const canView = (req: Request, type: string) => canEdit(req, type) || canApprove(req, type);
export const viewableTypes = (req: Request) => contentTypes.filter((t) => canView(req, t.type)).map((t) => t.type);

export function typeOr404(name: string): ContentType {
  const type = contentType(name);
  if (!type) throw notFound("Content category");
  return type;
}
function need(allowed: boolean) {
  if (!allowed) throw forbidden();
}

const me = (req: Request) => ({ id: req.auth!.admin.id, name: req.auth!.admin.name });

async function checkFiles(req: Request, files: FileRef[], tx: Tx, itemId: number | null) {
  for (const ref of files) {
    const file = await tx.storedFile.findUnique({ where: { id: ref.id }, include: { versions: { include: { version: true } } } });
    // Only the uploader's own new files, or files already on this item, may be attached.
    const usable = file && (file.uploadedById === req.auth!.admin.id || file.versions.some((v) => v.version.itemId === itemId));
    if (!file || !usable) throw badRequest("Please correct the highlighted fields.", { [ref.field]: "Upload the file again." });
    const isPdf = file.mimeType === "application/pdf";
    if (isPdf !== (ref.kind === "pdf")) {
      throw badRequest("Please correct the highlighted fields.", { [ref.field]: ref.kind === "pdf" ? "Upload a PDF file." : "Upload a picture." });
    }
  }
}

const fileLinks = (files: FileRef[]) => ({ create: [...new Set(files.map((f) => f.id))].map((fileId) => ({ fileId })) });

/** Serialises changes to one item so two administrators cannot open competing versions. */
async function lockItem(tx: Tx, itemId: number) {
  await tx.$queryRaw`SELECT id FROM ContentItem WHERE id = ${itemId} FOR UPDATE`;
  const item = await tx.contentItem.findUnique({ where: { id: itemId }, include: { publishedVersion: true } });
  if (!item) throw notFound("Content");
  return item;
}

async function notifySubmitted(type: ContentType, itemId: number, title: string, by: string, db: Tx) {
  await notify({ type: "CONTENT_SUBMITTED", title: `Approval needed: ${type.label}`, body: `${by} submitted "${title}" for approval.`, link: `/admin/content-management/item/${itemId}`, requiredPermission: `content.${type.type}.approve` }, db);
}

async function addVersion(tx: Tx, req: Request, args: { type: ContentType; itemId: number; operation: ContentOperation; data: Data; files: FileRef[]; submit: boolean }) {
  const last = await tx.contentVersion.aggregate({ where: { itemId: args.itemId }, _max: { versionNo: true } });
  const actor = me(req);
  const version = await tx.contentVersion.create({
    data: {
      itemId: args.itemId,
      versionNo: (last._max.versionNo ?? 0) + 1,
      operation: args.operation,
      data: args.data as Prisma.InputJsonValue,
      createdById: actor.id,
      createdByName: actor.name,
      status: args.submit ? "PENDING" : "DRAFT",
      ...(args.submit ? { submittedById: actor.id, submittedName: actor.name, submittedAt: new Date() } : {}),
      files: fileLinks(args.files),
    },
  });
  const title = titleOf(args.type, args.data);
  const verb = { CREATE: "created", UPDATE: "changed", ARCHIVE: "requested removal of", RESTORE: "restored" }[args.operation];
  await audit(req, { action: `CONTENT_${args.operation}`, module: "content", recordId: args.itemId, summary: `${actor.name} ${verb} ${args.type.singular} "${title}" (version ${version.versionNo}${args.submit ? ", submitted for approval" : ", draft"})`, after: args.data }, tx);
  if (args.submit) await notifySubmitted(args.type, args.itemId, title, actor.name, tx);
  return version;
}

export async function createItem(req: Request, typeName: string, input: { data: unknown; submit: boolean; key?: string }) {
  const type = typeOr404(typeName);
  need(canEdit(req, type.type));
  let key: string | null = null;
  if (type.keyed === "provided") {
    key = input.key ?? "";
    const valid = type.keyOptions ? type.keyOptions.some((o) => o.value === key) : /^[A-Za-z][A-Za-z0-9._-]{1,110}$/.test(key);
    if (!valid) throw badRequest("Choose what you would like to change.");
    if (await prisma.contentItem.findUnique({ where: { type_key: { type: type.type, key } } })) {
      throw conflict("This already has a managed version. Open it and change it instead.");
    }
  }
  const { data, files } = validateData(type, input.data, key);
  if (type.keyed === "slug") {
    const base = slugify(titleOf(type, data)) || type.type;
    key = base;
    for (let n = 2; await prisma.contentItem.findUnique({ where: { type_key: { type: type.type, key } } }); n++) key = `${base}-${n}`;
  }
  return prisma.$transaction(async (tx) => {
    await checkFiles(req, files, tx, null);
    const item = await tx.contentItem.create({ data: { type: type.type, key, title: titleOf(type, data), sortOrder: Number(data.displayOrder ?? 0), createdById: req.auth!.admin.id } });
    const version = await addVersion(tx, req, { type, itemId: item.id, operation: "CREATE", data, files, submit: input.submit });
    return { itemId: item.id, versionId: version.id };
  });
}

export async function changeItem(req: Request, itemId: number, input: { operation: "UPDATE" | "ARCHIVE"; data?: unknown; submit: boolean }) {
  return prisma.$transaction(async (tx) => {
    const item = await lockItem(tx, itemId);
    const type = typeOr404(item.type);
    need(canEdit(req, type.type));
    if (await tx.contentVersion.findFirst({ where: { itemId, status: { in: OPEN } } })) {
      throw conflict("A change is already waiting on this item. It must be finished or withdrawn first.");
    }
    let source = input.data;
    if (input.operation === "ARCHIVE") {
      if (!item.publishedVersion || item.isArchived) throw conflict("This item is not currently on the website.");
      source = item.publishedVersion.data;
    } else if (item.isArchived && type.keyed !== "provided") {
      throw conflict("This item is archived. Restore an earlier version instead.");
    }
    const { data, files } = validateData(type, source, item.key);
    // An archive request keeps the files of the version being removed.
    if (input.operation !== "ARCHIVE") await checkFiles(req, files, tx, itemId);
    const version = await addVersion(tx, req, { type, itemId, operation: input.operation, data, files, submit: input.submit });
    return { itemId, versionId: version.id };
  });
}

async function findVersion(tx: Tx, versionId: number) {
  const found = await tx.contentVersion.findUnique({ where: { id: versionId }, select: { itemId: true } });
  if (!found) throw notFound("Version");
  const item = await lockItem(tx, found.itemId);
  const version = await tx.contentVersion.findUniqueOrThrow({ where: { id: versionId } });
  return { item, version, type: typeOr404(item.type) };
}

/** A draft belongs to its author. Drafts from the initial import can be taken up by any editor. */
function ownsDraft(req: Request, createdById: number | null) {
  return createdById === null || createdById === req.auth!.admin.id;
}

export async function updateDraft(req: Request, versionId: number, input: { data: unknown; submit: boolean }) {
  return prisma.$transaction(async (tx) => {
    const { item, version, type } = await findVersion(tx, versionId);
    need(canEdit(req, type.type));
    if (version.status !== "DRAFT") throw conflict("Only a draft can be edited.");
    if (!ownsDraft(req, version.createdById)) throw forbidden("Only the author can edit this draft.");
    const { data, files } = validateData(type, input.data, item.key);
    await checkFiles(req, files, tx, item.id);
    const actor = me(req);
    await tx.contentVersionFile.deleteMany({ where: { versionId } });
    await tx.contentVersion.update({
      where: { id: versionId },
      data: {
        data: data as Prisma.InputJsonValue,
        files: fileLinks(files),
        ...(input.submit ? { status: "PENDING", submittedById: actor.id, submittedName: actor.name, submittedAt: new Date() } : {}),
      },
    });
    if (!item.publishedVersionId) await tx.contentItem.update({ where: { id: item.id }, data: { title: titleOf(type, data) } });
    await audit(req, { action: input.submit ? "CONTENT_SUBMITTED" : "CONTENT_DRAFT_SAVED", module: "content", recordId: item.id, summary: `${actor.name} ${input.submit ? "submitted" : "saved"} "${titleOf(type, data)}" (version ${version.versionNo})`, before: version.data, after: data }, tx);
    if (input.submit) await notifySubmitted(type, item.id, titleOf(type, data), actor.name, tx);
    return { itemId: item.id, versionId };
  });
}

export type Transition = "submit" | "withdraw" | "approve" | "reject" | "publish";

export async function transition(req: Request, versionId: number, action: Transition, note: string, andPublish = false) {
  return prisma.$transaction(async (tx) => {
    const { item, version, type } = await findVersion(tx, versionId);
    const actor = me(req);
    const title = titleOf(type, version.data as Data);
    const log = (name: string, summary: string) => audit(req, { action: name, module: "content", recordId: item.id, summary: `${summary} "${title}" (version ${version.versionNo})`, context: note ? { note } : undefined }, tx);
    const tellSubmitter = async (name: string, heading: string) => {
      if (version.submittedById && version.submittedById !== actor.id) {
        await notify({ type: name, title: heading, body: `"${title}" (${type.label}) was ${heading.toLowerCase().replace("change ", "")} by ${actor.name}.${note ? ` Note: ${note}` : ""}`, link: `/admin/content-management/item/${item.id}`, targetAdminId: version.submittedById }, tx);
      }
    };
    // Separation of duties: nobody reviews their own change, except a Super Administrator.
    const own = version.submittedById === actor.id || version.createdById === actor.id;
    const mayReview = () => {
      if (own && !req.auth!.admin.isSuperAdmin) {
        throw forbidden("You cannot approve or reject your own change. Another authorised administrator must review it.");
      }
    };
    const expect = (status: VersionStatus) => {
      if (version.status !== status) throw conflict(`This version is ${version.status.toLowerCase()} and cannot be processed this way.`);
    };

    const publish = async () => {
      const now = new Date();
      if (item.publishedVersionId) await tx.contentVersion.update({ where: { id: item.publishedVersionId }, data: { status: "SUPERSEDED" } });
      await tx.contentVersion.update({ where: { id: versionId }, data: { status: "PUBLISHED", publishedAt: now, publishedById: actor.id, publishedName: actor.name } });
      const data = version.data as Data;
      await tx.contentItem.update({
        where: { id: item.id },
        data: { publishedVersionId: versionId, isArchived: version.operation === "ARCHIVE", title, sortOrder: Number(data.displayOrder ?? 0) },
      });
      await log(version.operation === "ARCHIVE" ? "CONTENT_ARCHIVED" : "CONTENT_PUBLISHED", `${actor.name} ${version.operation === "ARCHIVE" ? "removed from the website" : "published"}`);
      await tellSubmitter("CONTENT_PUBLISHED", "Change published");
    };

    if (action === "submit") {
      need(canEdit(req, type.type));
      expect("DRAFT");
      if (!ownsDraft(req, version.createdById)) throw forbidden("Only the author can submit this draft.");
      validateData(type, version.data, item.key);
      await tx.contentVersion.update({ where: { id: versionId }, data: { status: "PENDING", submittedById: actor.id, submittedName: actor.name, submittedAt: new Date() } });
      await log("CONTENT_SUBMITTED", `${actor.name} submitted`);
      await notifySubmitted(type, item.id, title, actor.name, tx);
    } else if (action === "withdraw") {
      need(canEdit(req, type.type));
      if (!OPEN.includes(version.status)) expect("DRAFT");
      if (!ownsDraft(req, version.submittedById ?? version.createdById) && !canApprove(req, type.type)) throw forbidden("Only the author or an approver can withdraw this change.");
      await tx.contentVersion.update({ where: { id: versionId }, data: { status: "REJECTED", reviewedById: actor.id, reviewedName: actor.name, reviewedAt: new Date(), reviewNote: note || "Withdrawn before publication" } });
      await log("CONTENT_WITHDRAWN", `${actor.name} withdrew`);
    } else if (action === "approve") {
      need(canApprove(req, type.type));
      expect("PENDING");
      mayReview();
      await tx.contentVersion.update({ where: { id: versionId }, data: { status: "APPROVED", reviewedById: actor.id, reviewedName: actor.name, reviewedAt: new Date(), reviewNote: note || null } });
      await log("CONTENT_APPROVED", `${actor.name} approved${own ? " their own change" : ""}`);
      if (andPublish) await publish();
      else await tellSubmitter("CONTENT_APPROVED", "Change approved");
    } else if (action === "reject") {
      need(canApprove(req, type.type));
      expect("PENDING");
      mayReview();
      if (!note) throw badRequest("Please correct the highlighted fields.", { note: "Say why the change is rejected." });
      await tx.contentVersion.update({ where: { id: versionId }, data: { status: "REJECTED", reviewedById: actor.id, reviewedName: actor.name, reviewedAt: new Date(), reviewNote: note } });
      await log("CONTENT_REJECTED", `${actor.name} rejected`);
      await tellSubmitter("CONTENT_REJECTED", "Change rejected");
    } else {
      need(canApprove(req, type.type));
      expect("APPROVED");
      await publish();
    }
    return { itemId: item.id, versionId };
  });
}

/** Restoring never rewrites history: the old data becomes a new version that needs approval. */
export async function restoreVersion(req: Request, versionId: number) {
  return prisma.$transaction(async (tx) => {
    const { item, version, type } = await findVersion(tx, versionId);
    need(canEdit(req, type.type));
    if (!["PUBLISHED", "SUPERSEDED", "REJECTED"].includes(version.status)) throw conflict("This version cannot be restored.");
    if (version.status === "PUBLISHED" && !item.isArchived) throw conflict("This version is already on the website.");
    if (await tx.contentVersion.findFirst({ where: { itemId: item.id, status: { in: OPEN } } })) {
      throw conflict("A change is already waiting on this item. It must be finished or withdrawn first.");
    }
    const { data, files } = validateData(type, version.data, item.key);
    const created = await addVersion(tx, req, { type, itemId: item.id, operation: "RESTORE", data, files, submit: true });
    return { itemId: item.id, versionId: created.id };
  });
}
