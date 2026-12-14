import { Router, type Request } from "express";
import { z } from "zod";
import { audit } from "../../lib/audit.js";
import { conflict, forbidden, notFound } from "../../lib/errors.js";
import { idParam, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { permissionCatalog } from "./permissions.js";

export const rolesRouter = Router();
rolesRouter.use(requireAuth);

const codes = new Set(permissionCatalog.map((p) => p.code));
const schema = z.strictObject({
  name: z.string().trim().min(2, "Enter a role name.").max(80),
  description: z.string().trim().max(255).default(""),
  permissions: z.array(z.string().refine((c) => codes.has(c), "Unknown permission.")).max(300),
});

const include = { permissions: true, _count: { select: { admins: true } } } as const;
const present = (r: { id: number; name: string; description: string | null; permissions: { permissionCode: string }[]; _count: { admins: number } }) => ({
  id: r.id,
  name: r.name,
  description: r.description ?? "",
  permissions: r.permissions.map((p) => p.permissionCode),
  adminCount: r._count.admins,
});

async function find(id: number) {
  const role = await prisma.role.findUnique({ where: { id }, include });
  if (!role) throw notFound("Role");
  return role;
}

/** Non-super administrators cannot grant or remove what they do not hold, or edit their own role. */
async function assertAllowed(req: Request, affected: string[], roleId?: number) {
  if (req.auth!.admin.isSuperAdmin) return;
  if (affected.some((c) => !req.auth!.permissions.has(c))) throw forbidden("You can only manage permissions that you hold.");
  if (roleId && (await prisma.adminRole.findUnique({ where: { adminId_roleId: { adminId: req.auth!.admin.id, roleId } } }))) {
    throw forbidden("You cannot change a role assigned to yourself.");
  }
}

const read = requirePermission("roles.manage", "admins.view", "admins.manage");

rolesRouter.get("/", read, async (_req, res) => {
  res.json({ data: (await prisma.role.findMany({ include, orderBy: { name: "asc" } })).map(present) });
});

rolesRouter.get("/permissions", read, (_req, res) => {
  res.json({ data: permissionCatalog });
});

const grants = (list: string[]) => ({ create: list.map((permissionCode) => ({ permissionCode })) });

rolesRouter.post("/", requirePermission("roles.manage"), async (req, res) => {
  const input = parse(schema, req.body);
  await assertAllowed(req, input.permissions);
  const role = await prisma.role.create({
    data: { name: input.name, description: input.description, permissions: grants([...new Set(input.permissions)]) },
    include,
  });
  await audit(req, { action: "ROLE_CREATED", module: "roles", recordId: role.id, summary: `Created role ${role.name}`, after: present(role) });
  res.status(201).json({ data: present(role) });
});

rolesRouter.put("/:id", requirePermission("roles.manage"), async (req, res) => {
  const id = idParam(req.params.id);
  const input = parse(schema, req.body);
  const before = present(await find(id));
  const next = [...new Set(input.permissions)];
  const changed = [...next.filter((c) => !before.permissions.includes(c)), ...before.permissions.filter((c) => !next.includes(c))];
  await assertAllowed(req, changed, id);
  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { roleId: id } }),
    prisma.role.update({ where: { id }, data: { name: input.name, description: input.description, permissions: grants(next) } }),
  ]);
  const after = present(await find(id));
  await audit(req, { action: "PERMISSIONS_CHANGED", module: "roles", recordId: id, summary: `Updated role ${after.name}`, before, after });
  res.json({ data: after });
});

rolesRouter.delete("/:id", requirePermission("roles.manage"), async (req, res) => {
  const id = idParam(req.params.id);
  const role = present(await find(id));
  await assertAllowed(req, role.permissions, id);
  if (role.adminCount > 0) throw conflict("Remove this role from all administrators before deleting it.");
  await prisma.role.delete({ where: { id } });
  await audit(req, { action: "ROLE_DELETED", module: "roles", recordId: id, summary: `Deleted role ${role.name}`, before: role });
  res.status(204).end();
});
