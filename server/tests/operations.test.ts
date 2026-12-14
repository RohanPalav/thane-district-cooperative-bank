import request from "supertest";
import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { app, makeAdmin, signIn } from "./helpers.js";

const submit = (body: object) => request(app).post("/api/v1/public/enquiries").send(body);

describe("enquiry to resolution", () => {
  it("stores, counts, notifies, tracks and audits an enquiry", async () => {
    const officer = await makeAdmin({ permissions: ["enquiries.view", "enquiries.manage"] });
    const client = await signIn(officer.loginId);
    const before = (await client.get("/dashboard")).body.data.enquiries;

    const res = await submit({ type: "CONTACT", name: "Asha", mobile: "9876543210", email: "asha@example.com", message: "Loan query" });
    expect(res.status).toBe(201);
    const row = await prisma.enquiry.findUniqueOrThrow({ where: { reference: res.body.data.reference } });

    const after = (await client.get("/dashboard")).body.data.enquiries;
    expect(after.new).toBe(before.new + 1);
    expect(after.trend.at(-1).count).toBeGreaterThan(0);

    const list = (await client.get("/notifications?filter=unread")).body.data;
    const note = list.find((n: any) => n.link === `/admin/enquiries/${row.id}`);
    expect(note).toBeDefined();
    expect((await client.post(`/notifications/${note.id}/read`)).status).toBe(204);
    expect((await client.get(`/notifications/${note.id}`)).body.data.isRead).toBe(true);

    const stranger = await signIn((await makeAdmin({ permissions: ["audit.view"] })).loginId);
    expect((await stranger.get(`/notifications/${note.id}`)).status).toBe(404);

    expect((await client.patch(`/enquiries/${row.id}`, { status: "REVIEWED", note: "Called" })).status).toBe(200);
    const done = await client.patch(`/enquiries/${row.id}`, { status: "RESOLVED" });
    expect(done.body.data.events.map((e: any) => e.toStatus)).toEqual(["NEW", "REVIEWED", "RESOLVED"]);
    expect((await client.patch(`/enquiries/${row.id}`, { status: "NEW" })).status).toBe(400);

    const logs = (await stranger.get(`/audit-logs?module=enquiries&q=${row.reference}`)).body.data;
    expect(logs.map((l: any) => l.action)).toContain("ENQUIRY_STATUS_CHANGED");
  });

  it("sends a Super Administrator everything and other administrators enquiries only", async () => {
    const clerk = await signIn((await makeAdmin({ permissions: ["enquiries.view", "content.notice.approve", "admins.view"] })).loginId);
    const boss = await signIn((await makeAdmin({ superAdmin: true })).loginId);
    const writer = await signIn((await makeAdmin({ permissions: ["content.notice.edit"] })).loginId);
    await writer.post("/content/types/notice/items", { data: { title: { en: "Popup", mr: "" }, body: { en: "Text", mr: "" } }, submit: true });
    await submit({ type: "CALLBACK", name: "Ravi", mobile: "9876543210", message: "Please call about a gold loan" });

    const kinds = async (who: typeof clerk) => [...new Set((await who.get("/notifications?pageSize=100")).body.data.map((n: any) => n.type))];
    expect(await kinds(clerk)).toEqual(["ENQUIRY"]);
    expect(await kinds(boss)).toEqual(expect.arrayContaining(["ENQUIRY", "CONTENT_SUBMITTED"]));
    expect(await prisma.enquiry.count({ where: { message: "Please call about a gold loan" } })).toBe(1);
  });

  it("encrypts account numbers and reveals them only with permission, on the record", async () => {
    const res = await submit({ type: "SERVICE_REGISTRATION", name: "Ravi", customerNumber: "CUST12345", accountNumber: "000111222333", serviceType: "SMS Banking" });
    expect(res.status).toBe(201);
    const row = await prisma.enquiry.findUniqueOrThrow({ where: { reference: res.body.data.reference } });
    expect(row.accountNumberEnc).not.toContain("000111222333");
    const viewer = await signIn((await makeAdmin({ permissions: ["enquiries.view"] })).loginId);
    const shown = await viewer.get(`/enquiries/${row.id}`);
    expect(JSON.stringify(shown.body)).not.toMatch(/000111222333|CUST12345|Enc"/);
    expect(shown.body.data.accountLast4).toBe("2333");
    expect((await viewer.post(`/enquiries/${row.id}/reveal`)).status).toBe(403);
    const trusted = await signIn((await makeAdmin({ permissions: ["enquiries.view", "enquiries.sensitive"] })).loginId);
    expect((await trusted.post(`/enquiries/${row.id}/reveal`)).body.data.accountNumber).toBe("000111222333");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "SENSITIVE_DATA_VIEWED", recordId: String(row.id) } });
    expect(JSON.stringify(log)).not.toContain("000111222333");
  });

  it("rejects bad input and silently drops honeypot submissions", async () => {
    expect((await submit({ type: "CALLBACK", name: "A", mobile: "12" })).status).toBe(400);
    expect((await submit({ type: "CALLBACK", name: "Asha", mobile: "9876543210", status: "RESOLVED" })).status).toBe(400);
    const count = await prisma.enquiry.count();
    expect((await submit({ type: "CALLBACK", name: "Bot", mobile: "9876543210", website: "http://spam" })).status).toBe(201);
    expect(await prisma.enquiry.count()).toBe(count);
    expect((await request(app).get("/api/v1/public/enquiries")).status).not.toBe(200);
  });
});

describe("audit trail", () => {
  it("cannot be changed through the API or by ordinary database writes", async () => {
    const boss = await signIn((await makeAdmin({ superAdmin: true })).loginId);
    const first = (await boss.get("/audit-logs")).body.data[0];
    expect((await boss.put(`/audit-logs/${first.id}`, { summary: "x" })).status).toBe(404);
    expect((await boss.del(`/audit-logs/${first.id}`)).status).toBe(404);
    expect((await boss.post("/audit-logs", {})).status).toBe(404);
    await expect(prisma.auditLog.update({ where: { id: first.id }, data: { summary: "x" } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditLog.delete({ where: { id: first.id } })).rejects.toThrow(/append-only/);
  });

  it("never records secrets", async () => {
    const all = JSON.stringify(await prisma.auditLog.findMany());
    expect(all).not.toMatch(/Correct-Horse|Temporary-Pass|argon2|111111"/);
  });

  it("returns a safe message, not internal detail, for bad requests", async () => {
    const res = await request(app).post("/api/v1/public/enquiries").set("content-type", "application/json").send("{bad");
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|at |prisma/i);
  });
});
