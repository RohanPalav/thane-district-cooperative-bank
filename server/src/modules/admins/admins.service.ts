import type { Request } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { audit } from "../../lib/audit.js";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js";
import { notify } from "../../lib/notify.js";
import { prisma } from "../../lib/prisma.js";
import { revokeSessions } from "../auth/auth.service.js";
import { hashPassword, passwordSchema } from "../auth/password.js";

const optional = (schema: z.ZodString) => z.union([schema, z.literal("")]).nullish().transform((v) => v || null);

export const contactFields = {
  name: z.string().trim().min(2, "Enter the full name.").max(120),
  email: optional(z.string().trim().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address.")),
  mobile: optional(z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.")),
};

const designation = optional(z.string().trim().max(120));
const roleIds = z.array(z.number().int().positive()).max(30).default([]);
const invalidField = (field: string, message: string) => badRequest("Please correct the highlighted fields.", { [field]: message });

export const createSchema = z.strictObject({
  loginId: z.string().trim().regex(/^[A-Za-z0-9._-]{4,64}$/, "4 to 64 letters, numbers, dots, hyphens or underscores."),
  password: passwordSchema,
  ...contactFields,
  designation,
  isSuperAdmin: z.boolean().default(false),
  roleIds,
});

export const updateSchema = z.strictObject({ ...contactFields, designation, isSuperAdmin: z.boolean(), isActive: z.boolean(), roleIds });

const include = { roles: { include: { role: { include: { permissions: true } } } } } as const;
type Row = Prisma.AdministratorGetPayload<{ include: typeof include }>;

/** The only shape in which administrator records leave the server. */
export const present = (a: Row) => ({
  id: a.id,
  loginId: a.loginId,
  name: a.name,
  email: a.email,
  mobile: a.mobile,
  designation: a.designation,
  isSuperAdmin: a.isSuperAdmin,
  isActive: a.isActive,
  isLocked: !!a.lockedUntil && a.lockedUntil > new Date(),
  mustChangePassword: a.mustChangePassword,
  roles: a.roles.map((r) => ({ id: r.role.id, name: r.role.name })),
  lastLoginAt: a.lastLoginAt,
  createdAt: a.createdAt,
});

export async function findAdmin(id: number) {
  const admin = await prisma.administrator.findUnique({ where: { id }, include });
  if (!admin) throw notFound("Administrator");
  return admin;
}

export async function listAdmins(q: string, status: string, page: number, pageSize: number) {
  const where: Prisma.AdministratorWhereInput = {
    ...(q ? { OR: [{ name: { contains: q } }, { loginId: { contains: q } }, { email: { contains: q } }] } : {}),
    ...(status === "active" ? { isActive: true } : status === "inactive" ? { isActive: false } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.administrator.findMany({ where, include, orderBy: { name: "asc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.administrator.count({ where }),
  ]);
  return { rows: rows.map(present), total };
}

/** A non-super administrator may only act on accounts and roles no more powerful than their own. */
function assertCanManage(req: Request, target: Row) {
  if (req.auth!.admin.isSuperAdmin) return;
  if (target.isSuperAdmin) throw forbidden("Only a Super Administrator can manage this account.");
  const extra = target.roles.some((r) => r.role.permissions.some((p) => !req.auth!.permissions.has(p.permissionCode)));
  if (extra) throw forbidden("This account has permissions that you do not hold.");
}

async function assertAssignable(req: Request, ids: number[]) {
  const roles = await prisma.role.findMany({ where: { id: { in: ids } }, include: { permissions: true } });
  if (roles.length !== new Set(ids).size) throw invalidField("roleIds", "One of the selected roles no longer exists.");
  if (req.auth!.admin.isSuperAdmin) return;
  if (roles.some((r) => r.permissions.some((p) => !req.auth!.permissions.has(p.permissionCode)))) {
    throw forbidden("You cannot assign a role with permissions that you do not hold.");
  }
}

export async function createAdmin(req: Request, input: z.infer<typeof createSchema>) {
  if (input.isSuperAdmin && !req.auth!.admin.isSuperAdmin) throw forbidden("Only a Super Administrator can create another.");
  await assertAssignable(req, input.roleIds);
  if (input.password.toLowerCase().includes(input.loginId.toLowerCase())) throw invalidField("password", "The password must not contain the login ID.");
  if (await prisma.administrator.findUnique({ where: { loginId: input.loginId } })) throw invalidField("loginId", "This login ID is already in use.");
  const { password, roleIds: ids, ...data } = input;
  const admin = await prisma.administrator.create({
    data: {
      ...data,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
      createdById: req.auth!.admin.id,
      roles: { create: [...new Set(ids)].map((roleId) => ({ roleId })) },
    },
    include,
  });
  await audit(req, { action: "ADMIN_CREATED", module: "administrators", recordId: admin.id, summary: `Created administrator ${admin.loginId}`, after: present(admin) });
  await notify({ type: "ADMIN", title: "Administrator account created", body: `${admin.name} (${admin.loginId}) was added.`, link: "/admin/administrators", requiredPermission: "admins.view" });
  return present(admin);
}

export async function updateAdmin(req: Request, id: number, input: z.infer<typeof updateSchema>) {
  const before = await findAdmin(id);
  assertCanManage(req, before);
  const self = id === req.auth!.admin.id;
  const ids = [...new Set(input.roleIds)].sort((a, b) => a - b);
  const rolesChanged = ids.join() !== before.roles.map((r) => r.roleId).sort((a, b) => a - b).join();
  if (self && (rolesChanged || input.isActive !== before.isActive || input.isSuperAdmin !== before.isSuperAdmin)) {
    throw forbidden("You cannot change your own roles or account status.");
  }
  if (input.isSuperAdmin !== before.isSuperAdmin && !req.auth!.admin.isSuperAdmin) throw forbidden("Only a Super Administrator can change this.");
  if (rolesChanged) await assertAssignable(req, ids);

  const { roleIds: _, ...data } = input;
  await prisma.$transaction(
    async (tx) => {
      if (before.isSuperAdmin && before.isActive && (!input.isSuperAdmin || !input.isActive)) {
        // Lock the Super Administrator rows so two demotions cannot run at once.
        const rows = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM Administrator WHERE isSuperAdmin = 1 AND isActive = 1 FOR UPDATE`;
        if (!rows.some((r) => r.id !== id)) throw conflict("This is the last active Super Administrator and cannot be removed.");
      }
      await tx.administrator.update({ where: { id }, data });
      if (rolesChanged) {
        await tx.adminRole.deleteMany({ where: { adminId: id } });
        await tx.adminRole.createMany({ data: ids.map((roleId) => ({ adminId: id, roleId })) });
      }
    },
    { isolationLevel: "ReadCommitted" },
  );
  const after = await findAdmin(id);
  if (!input.isActive) await revokeSessions(id);
  const action = before.isActive !== input.isActive ? (input.isActive ? "ADMIN_ACTIVATED" : "ADMIN_DEACTIVATED") : "ADMIN_UPDATED";
  await audit(req, { action, module: "administrators", recordId: id, summary: `Updated administrator ${after.loginId}`, before: present(before), after: present(after) });
  return present(after);
}

export async function resetPassword(req: Request, id: number, password: string) {
  const target = await findAdmin(id);
  assertCanManage(req, target);
  if (id === req.auth!.admin.id) throw forbidden("Use My Profile to change your own password.");
  await prisma.administrator.update({
    where: { id },
    data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLoginCount: 0, lockedUntil: null },
  });
  await revokeSessions(id);
  await audit(req, { action: "PASSWORD_RESET", module: "administrators", recordId: id, summary: `Reset password of ${target.loginId}` });
}

export async function unlockAdmin(req: Request, id: number) {
  const target = await findAdmin(id);
  assertCanManage(req, target);
  await prisma.administrator.update({ where: { id }, data: { failedLoginCount: 0, lockedUntil: null } });
  await audit(req, { action: "ADMIN_UNLOCKED", module: "administrators", recordId: id, summary: `Unlocked ${target.loginId}` });
}
