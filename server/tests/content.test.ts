import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { app, makeAdmin, signIn } from "./helpers.js";

type Client = Awaited<ReturnType<typeof signIn>>;
let editor: Client;
let approver: Client;
let outsider: Client;

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const notice = (title: string, extra: object = {}) => ({ title: { en: title, mr: "सूचना" }, body: { en: "Body text", mr: "" }, ...extra });
const published = async (type = "notice") => (await request(app).get("/api/v1/public/content")).body.data[type] ?? [];
const titles = async () => (await published()).map((n: any) => n.title.en);

beforeAll(async () => {
  editor = await signIn((await makeAdmin({ permissions: ["content.notice.edit", "content.notice.approve", "content.chatbot.edit"] })).loginId);
  approver = await signIn((await makeAdmin({ permissions: ["content.notice.approve"] })).loginId);
  outsider = await signIn((await makeAdmin({ permissions: ["content.atm.edit", "content.atm.approve"] })).loginId);
});

describe("content workflow", () => {
  it("publishes only after independent approval, keeping the live version until then", async () => {
    const created = await editor.post("/content/types/notice/items", { data: notice("First"), submit: false });
    expect(created.status).toBe(201);
    const { itemId, versionId } = created.body.data;
    expect(await titles()).not.toContain("First");
    expect((await editor.post(`/content/versions/${versionId}/submit`)).status).toBe(200);
    expect(await titles()).not.toContain("First");

    const self = await editor.post(`/content/versions/${versionId}/approve`, { publish: true });
    expect(self.status).toBe(403);
    expect((await outsider.post(`/content/versions/${versionId}/approve`)).status).toBe(403);
    expect((await approver.post(`/content/versions/${versionId}/publish`)).status).toBe(409);
    expect((await approver.post(`/content/versions/${versionId}/approve`)).status).toBe(200);
    expect(await titles()).not.toContain("First");
    expect((await approver.post(`/content/versions/${versionId}/publish`)).status).toBe(200);
    expect(await titles()).toContain("First");

    const change = await editor.post(`/content/items/${itemId}/versions`, { operation: "UPDATE", data: notice("Second"), submit: true });
    expect(change.status).toBe(201);
    expect(await titles()).toContain("First");
    expect(await titles()).not.toContain("Second");
    const competing = await editor.post(`/content/items/${itemId}/versions`, { operation: "UPDATE", data: notice("Third"), submit: true });
    expect(competing.status).toBe(409);

    expect((await approver.post(`/content/versions/${change.body.data.versionId}/reject`)).status).toBe(400);
    expect((await approver.post(`/content/versions/${change.body.data.versionId}/reject`, { note: "Wrong date" })).status).toBe(200);
    expect(await titles()).toContain("First");

    const again = await editor.post(`/content/items/${itemId}/versions`, { operation: "UPDATE", data: notice("Second"), submit: true });
    await approver.post(`/content/versions/${again.body.data.versionId}/approve`, { publish: true });
    expect(await titles()).toContain("Second");
    expect(await titles()).not.toContain("First");

    // Archive needs approval too; history is kept and can be restored.
    const archive = await editor.post(`/content/items/${itemId}/versions`, { operation: "ARCHIVE", submit: true });
    expect(await titles()).toContain("Second");
    await approver.post(`/content/versions/${archive.body.data.versionId}/approve`, { publish: true });
    expect(await titles()).not.toContain("Second");
    const restore = await editor.post(`/content/versions/${versionId}/restore`);
    expect(restore.status).toBe(201);
    await approver.post(`/content/versions/${restore.body.data.versionId}/approve`, { publish: true });
    expect(await titles()).toContain("First");

    const history = (await editor.get(`/content/items/${itemId}`)).body.data.versions;
    expect(history.map((v: any) => v.status)).toEqual(["PUBLISHED", "SUPERSEDED", "SUPERSEDED", "REJECTED", "SUPERSEDED"]);
    expect(history[0]).toMatchObject({ versionNo: 5, operation: "RESTORE" });
    expect(history[0].submittedName).toBeTruthy();
    expect(history[0].reviewedName).toBeTruthy();
  });

  it("lets a Super Administrator approve their own change and records that they did", async () => {
    const boss = await signIn((await makeAdmin({ superAdmin: true })).loginId);
    const { itemId, versionId } = (await boss.post("/content/types/notice/items", { data: notice("Boss"), submit: true })).body.data;
    expect(await titles()).not.toContain("Boss");
    expect((await boss.post(`/content/versions/${versionId}/approve`, { publish: true })).status).toBe(200);
    expect(await titles()).toContain("Boss");
    const entry = await prisma.auditLog.findFirst({ where: { action: "CONTENT_APPROVED", recordId: String(itemId) } });
    expect(entry?.summary).toContain("their own change");
  });

  it("hides notices outside their dates", async () => {
    const { versionId } = (await editor.post("/content/types/notice/items", { data: notice("Old", { endDate: "2000-01-01" }), submit: true })).body.data;
    await approver.post(`/content/versions/${versionId}/approve`, { publish: true });
    expect(await titles()).not.toContain("Old");
  });

  it("validates fields and refuses unsafe links and unknown fields", async () => {
    const chat = (data: object) => editor.post("/content/types/chatbot/items", { data, submit: false });
    const base = { question: { en: "Q" }, answer: { en: "A" } };
    expect((await chat({ ...base, linkPath: "javascript:alert(1)" })).status).toBe(400);
    expect((await chat({ ...base, linkPath: "//evil.example" })).status).toBe(400);
    expect((await chat({ ...base, publishedVersionId: 1 })).status).toBe(400);
    expect((await chat({ question: { en: "" }, answer: { en: "A" } })).body.error.fields["question.en"]).toBeDefined();
  });
});

describe("files", () => {
  it("accepts only real PDFs and images from permitted users", async () => {
    expect((await editor.upload("virus.exe", Buffer.from("MZ\x90\0\x03\0\0\0"))).status).toBe(400);
    expect((await editor.upload("virus.pdf", Buffer.from("MZ\x90\0\x03\0\0\0"))).status).toBe(400);
    expect((await editor.upload("page.html", PDF)).status).toBe(400);
    expect((await editor.upload("script.pdf", Buffer.from("%PDF-1.4\n<< /S /JavaScript >>\n%%EOF"))).status).toBe(400);
    expect((await approver.upload("ok.pdf", PDF)).status).toBe(403);
    const ok = await editor.upload("../../etc/सूचना.pdf", PDF);
    expect(ok.status).toBe(201);
    expect(ok.body.data.originalName).toBe("सूचना.pdf");
    const stored = await prisma.storedFile.findUniqueOrThrow({ where: { id: ok.body.data.id } });
    expect(stored.storageKey).not.toContain("..");
  });

  it("serves a file publicly only while its content is published", async () => {
    const fileId = (await editor.upload("notice.pdf", PDF)).body.data.id;
    const url = `/api/v1/public/files/${fileId}`;
    const { itemId, versionId } = (await editor.post("/content/types/notice/items", { data: notice("With file", { attachment: fileId }), submit: true })).body.data;
    expect((await request(app).get(url)).status).toBe(404);
    expect((await outsider.get(`/files/${fileId}`)).status).toBe(403);
    expect((await approver.get(`/files/${fileId}`)).status).toBe(200);
    await approver.post(`/content/versions/${versionId}/approve`, { publish: true });
    const served = await request(app).get(url);
    expect(served.status).toBe(200);
    expect(served.headers["x-content-type-options"]).toBe("nosniff");
    const archive = (await editor.post(`/content/items/${itemId}/versions`, { operation: "ARCHIVE", submit: true })).body.data;
    await approver.post(`/content/versions/${archive.versionId}/approve`, { publish: true });
    expect((await request(app).get(url)).status).toBe(404);
  });

  it("refuses to attach another administrator's unpublished upload", async () => {
    const fileId = (await editor.upload("mine.pdf", PDF)).body.data.id;
    const other = await signIn((await makeAdmin({ permissions: ["content.notice.edit"] })).loginId);
    const res = await other.post("/content/types/notice/items", { data: notice("Stolen", { attachment: fileId }), submit: false });
    expect(res.status).toBe(400);
  });
});
