import request from "supertest";
import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";
import { app, captcha, makeAdmin, PASSWORD, signIn } from "./helpers.js";

const login = (body: object) => request(app).post("/api/v1/auth/login").send(body);

describe("configuration", () => {
  const base = { DATABASE_URL: "mysql://x", DATA_ENCRYPTION_KEY: Buffer.alloc(32).toString("base64"), OTP_PROVIDER: "fixed", FIXED_OTP: "111111" };
  it("refuses the fixed OTP in production and when NODE_ENV is unset", () => {
    expect(() => loadEnv({ ...base, NODE_ENV: "production" })).toThrow(/not allowed/);
    expect(() => loadEnv(base)).toThrow(/not allowed/);
    expect(() => loadEnv({ ...base, NODE_ENV: "demo" })).not.toThrow();
  });
});

describe("sign in", () => {
  it("stores an Argon2id hash and never returns it", async () => {
    const admin = await makeAdmin({ superAdmin: true });
    expect(admin.passwordHash.startsWith("$argon2id$")).toBe(true);
    const client = await signIn(admin.loginId);
    for (const path of ["/auth/me", "/profile", "/admin/administrators", `/admin/administrators/${admin.id}`]) {
      const res = await client.get(path);
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);
    }
  });

  it("sets an HttpOnly SameSite=Strict cookie", async () => {
    const admin = await makeAdmin();
    const first = await login({ loginId: admin.loginId, password: PASSWORD, ...(await captcha()) });
    const res = await request(app).post("/api/v1/auth/verify-otp").send({ challengeId: first.body.data.challengeId, otp: "111111" });
    expect(res.headers["set-cookie"][0]).toMatch(/HttpOnly/);
    expect(res.headers["set-cookie"][0]).toMatch(/SameSite=Strict/);
  });

  it("accepts a CAPTCHA only once and rejects an expired one", async () => {
    const admin = await makeAdmin();
    const used = await captcha();
    expect((await login({ loginId: admin.loginId, password: PASSWORD, ...used })).status).toBe(200);
    expect((await login({ loginId: admin.loginId, password: PASSWORD, ...used })).body.error.code).toBe("CAPTCHA_FAILED");
    const old = await captcha();
    await prisma.captchaChallenge.update({ where: { id: old.captchaId }, data: { expiresAt: new Date(0) } });
    expect((await login({ loginId: admin.loginId, password: PASSWORD, ...old })).body.error.code).toBe("CAPTCHA_FAILED");
  });

  it("gives the same answer for unknown IDs and wrong passwords, then locks after five failures", async () => {
    const admin = await makeAdmin();
    const unknown = await login({ loginId: "nobody-here", password: PASSWORD, ...(await captcha()) });
    for (let i = 0; i < 5; i++) {
      const res = await login({ loginId: admin.loginId, password: "wrong", ...(await captcha()) });
      expect(res.body).toEqual(unknown.body);
    }
    const res = await login({ loginId: admin.loginId, password: PASSWORD, ...(await captcha()) });
    expect(res.status).toBe(401);
    expect((await prisma.administrator.findUnique({ where: { id: admin.id } }))!.lockedUntil).not.toBeNull();
  });

  it("limits OTP guesses and gives no session before the OTP", async () => {
    const admin = await makeAdmin();
    const agent = request.agent(app);
    const first = await agent.post("/api/v1/auth/login").send({ loginId: admin.loginId, password: PASSWORD, ...(await captcha()) });
    expect((await agent.get("/api/v1/auth/me")).status).toBe(401);
    const challengeId = first.body.data.challengeId;
    for (let i = 0; i < 5; i++) {
      expect((await agent.post("/api/v1/auth/verify-otp").send({ challengeId, otp: "000000" })).body.error.code).toBe("OTP_INCORRECT");
    }
    expect((await agent.post("/api/v1/auth/verify-otp").send({ challengeId, otp: "111111" })).body.error.code).toBe("CHALLENGE_EXPIRED");
  });

  it("requires the CSRF token and a matching origin for changes", async () => {
    const admin = await makeAdmin();
    const client = await signIn(admin.loginId);
    expect((await client.agent.post("/api/v1/auth/logout")).body.error.code).toBe("CSRF_FAILED");
    const foreign = await client.post("/auth/logout").set("origin", "https://evil.example");
    expect(foreign.status).toBe(403);
    expect((await client.post("/auth/logout")).status).toBe(204);
    expect((await client.get("/auth/me")).status).toBe(401);
  });

  it("keeps a session until sign-out, and ends it two minutes after its tab closes", async () => {
    const admin = await makeAdmin();
    const agent = await signIn(admin.loginId);
    const session = () => prisma.session.findFirstOrThrow({ where: { adminId: admin.id } });
    const minutesLeft = async () => ((await session()).expiresAt.getTime() - Date.now()) / 60_000;
    const age = (expiresAt: Date) => prisma.session.updateMany({ where: { adminId: admin.id }, data: { expiresAt } });

    // Hours without activity do not sign anyone out.
    await prisma.session.updateMany({ where: { adminId: admin.id }, data: { lastSeenAt: new Date(Date.now() - 12 * 3_600_000) } });
    expect((await agent.get("/auth/me")).status).toBe(200);

    expect((await agent.post("/auth/tab-closing")).status).toBe(204);
    expect(await minutesLeft()).toBeLessThanOrEqual(2);
    expect((await agent.get("/auth/me")).status).toBe(200);
    expect(await minutesLeft()).toBeGreaterThan(60);

    await agent.post("/auth/tab-closing");
    await age(new Date(Date.now() - 1000));
    expect((await agent.get("/auth/me")).status).toBe(401);
  });

  it("ends a session when the account is deactivated", async () => {
    const admin = await makeAdmin();
    const client = await signIn(admin.loginId);
    await prisma.administrator.update({ where: { id: admin.id }, data: { isActive: false } });
    expect((await client.get("/auth/me")).status).toBe(401);
  });

  it("forces a temporary password to be changed, ending other sessions", async () => {
    const admin = await makeAdmin({ superAdmin: true, mustChange: true });
    const other = await signIn(admin.loginId);
    const client = await signIn(admin.loginId);
    expect((await client.get("/dashboard")).body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");
    const next = "Another-Strong-Pass-7";
    const bad = await client.post("/profile/password", { currentPassword: "nope", newPassword: next, confirmPassword: next });
    expect(bad.body.error.fields.currentPassword).toBeDefined();
    const weak = await client.post("/profile/password", { currentPassword: PASSWORD, newPassword: "short", confirmPassword: "short" });
    expect(weak.status).toBe(400);
    const ok = await client.post("/profile/password", { currentPassword: PASSWORD, newPassword: next, confirmPassword: next });
    expect(ok.status).toBe(200);
    expect((await other.get("/auth/me")).status).toBe(401);
    expect((await client.get("/dashboard")).status).toBe(200);
    await signIn(admin.loginId, next);
  });

  it("does not let the profile page change roles or status", async () => {
    const admin = await makeAdmin();
    const client = await signIn(admin.loginId);
    const res = await client.patch("/profile", { name: "New Name", email: "", mobile: "", isSuperAdmin: true });
    expect(res.status).toBe(400);
  });
});
