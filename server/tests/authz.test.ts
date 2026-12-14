import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { makeAdmin, signIn } from "./helpers.js";

const newAdmin = (extra: object = {}) => ({ loginId: `n${Date.now()}${Math.floor(Math.random() * 1e6)}`, password: "Temporary-Pass-12", name: "New Person", ...extra });

describe("authorisation", () => {
  it("blocks every administrative area without permission", async () => {
    const client = await signIn((await makeAdmin({ permissions: [] })).loginId);
    for (const path of ["/admin/administrators", "/admin/roles", "/audit-logs", "/audit-logs/1", "/enquiries", "/content/types/notice/items"]) {
      expect((await client.get(path)).status, path).toBe(403);
    }
    expect((await client.post("/admin/administrators", newAdmin())).status).toBe(403);
    expect((await client.get("/content/types")).body.data).toEqual([]);
    const dashboard = (await client.get("/dashboard")).body.data;
    expect(dashboard).toEqual({});
  });

  it("requires a session for protected APIs", async () => {
    const { app } = await import("./helpers.js");
    const request = (await import("supertest")).default;
    for (const path of ["/dashboard", "/profile", "/enquiries", "/audit-logs", "/content/types", "/notifications"]) {
      expect((await request(app).get(`/api/v1${path}`)).status, path).toBe(401);
    }
  });

  it("prevents privilege escalation through administrators and roles", async () => {
    const superAdmin = await makeAdmin({ superAdmin: true });
    const manager = await makeAdmin({ permissions: ["admins.manage", "admins.view", "roles.manage"] });
    const powerful = await makeAdmin({ permissions: ["audit.view"] });
    const client = await signIn(manager.loginId);

    expect((await client.post("/admin/administrators", newAdmin({ isSuperAdmin: true }))).status).toBe(403);
    expect((await client.post("/admin/administrators", newAdmin({ roleIds: [powerful.roleId] }))).status).toBe(403);
    expect((await client.post(`/admin/administrators/${superAdmin.id}/reset-password`, { password: "Temporary-Pass-12" })).status).toBe(403);
    expect((await client.post(`/admin/administrators/${powerful.id}/reset-password`, { password: "Temporary-Pass-12" })).status).toBe(403);
    expect((await client.post("/admin/roles", { name: "sneaky", permissions: ["audit.view"] })).status).toBe(403);
    expect((await client.put(`/admin/roles/${manager.roleId}`, { name: "mine", permissions: ["admins.manage"] })).status).toBe(403);
    const self = { name: manager.name, isSuperAdmin: false, isActive: true, roleIds: [] };
    expect((await client.put(`/admin/administrators/${manager.id}`, self)).status).toBe(403);

    const ok = await client.post("/admin/administrators", newAdmin({ roleIds: [manager.roleId] }));
    expect(ok.status).toBe(201);
    expect(ok.body.data.mustChangePassword).toBe(true);
  });

  it("protects the last active Super Administrator", async () => {
    await prisma.administrator.updateMany({ data: { isSuperAdmin: false } });
    const only = await makeAdmin({ superAdmin: true });
    const manager = await makeAdmin({ permissions: ["admins.manage"] });
    const client = await signIn(only.loginId);
    const second = await client.post("/admin/administrators", newAdmin({ isSuperAdmin: true }));
    const change = { name: "x y", isSuperAdmin: false, isActive: false, roleIds: [] };
    // With two, one can be demoted.
    expect((await client.put(`/admin/administrators/${second.body.data.id}`, change)).status).toBe(200);
    expect((await (await signIn(manager.loginId)).put(`/admin/administrators/${only.id}`, change)).status).toBe(403);
    expect((await client.put(`/admin/administrators/${only.id}`, { ...change, name: only.name })).status).toBe(403);
    expect(await prisma.administrator.count({ where: { isSuperAdmin: true, isActive: true } })).toBe(1);
  });
});
