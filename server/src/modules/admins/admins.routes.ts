import { Router } from "express";
import { z } from "zod";
import { idParam, pageQuery, paged, parse } from "../../lib/http.js";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { passwordSchema } from "../auth/password.js";
import * as service from "./admins.service.js";

export const adminsRouter = Router();
adminsRouter.use(requireAuth);

const view = requirePermission("admins.view", "admins.manage");
const manage = requirePermission("admins.manage");

adminsRouter.get("/", view, async (req, res) => {
  const q = parse(pageQuery.extend({ q: z.string().trim().max(100).default(""), status: z.enum(["", "active", "inactive"]).default("") }), req.query);
  const { rows, total } = await service.listAdmins(q.q, q.status, q.page, q.pageSize);
  res.json(paged(rows, total, q.page, q.pageSize));
});

adminsRouter.get("/:id", view, async (req, res) => {
  res.json({ data: service.present(await service.findAdmin(idParam(req.params.id))) });
});

adminsRouter.post("/", manage, async (req, res) => {
  res.status(201).json({ data: await service.createAdmin(req, parse(service.createSchema, req.body)) });
});

adminsRouter.put("/:id", manage, async (req, res) => {
  res.json({ data: await service.updateAdmin(req, idParam(req.params.id), parse(service.updateSchema, req.body)) });
});

adminsRouter.post("/:id/reset-password", manage, async (req, res) => {
  const { password } = parse(z.object({ password: passwordSchema }), req.body);
  await service.resetPassword(req, idParam(req.params.id), password);
  res.status(204).end();
});

adminsRouter.post("/:id/unlock", manage, async (req, res) => {
  await service.unlockAdmin(req, idParam(req.params.id));
  res.status(204).end();
});
