import { prisma } from "../../lib/prisma.js";
import { permissionCatalog } from "./permissions.js";

/** Keeps the permission table in step with the code. Roles themselves are never touched. */
export async function syncPermissions() {
  for (const p of permissionCatalog) {
    await prisma.permission.upsert({ where: { code: p.code }, create: p, update: p });
  }
  await prisma.permission.deleteMany({ where: { code: { notIn: permissionCatalog.map((p) => p.code) } } });
}
