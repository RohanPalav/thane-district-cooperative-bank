import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { hashPassword } from "../src/modules/auth/password.js";
import { syncPermissions } from "../src/modules/roles/sync.js";

export const app = createApp();
export const PASSWORD = "Correct-Horse-9-Battery";
let counter = 0;

export async function makeAdmin(options: { superAdmin?: boolean; permissions?: string[]; mustChange?: boolean } = {}) {
  await syncPermissions();
  const n = ++counter;
  const loginId = `user${Date.now()}${n}`;
  const role = options.permissions
    ? await prisma.role.create({ data: { name: `role-${loginId}`, permissions: { create: options.permissions.map((permissionCode) => ({ permissionCode })) } } })
    : null;
  const admin = await prisma.administrator.create({
    data: {
      loginId,
      name: `Test User ${n}`,
      passwordHash: await hashPassword(PASSWORD),
      isSuperAdmin: !!options.superAdmin,
      mustChangePassword: !!options.mustChange,
      ...(role ? { roles: { create: { roleId: role.id } } } : {}),
    },
  });
  return { ...admin, roleId: role?.id };
}

export async function captcha() {
  const { body } = await request(app).get("/api/v1/auth/captcha");
  return { captchaId: body.data.captchaId as string, captcha: body.data.answer as string };
}

/** A signed-in client: cookie kept by the agent, CSRF header added to every change. */
export async function signIn(loginId: string, password = PASSWORD) {
  const agent = request.agent(app);
  const login = await agent.post("/api/v1/auth/login").send({ loginId, password, ...(await captcha()) });
  if (login.status !== 200) throw new Error(`login failed: ${JSON.stringify(login.body)}`);
  const verify = await agent.post("/api/v1/auth/verify-otp").send({ challengeId: login.body.data.challengeId, otp: "111111" });
  if (verify.status !== 200) throw new Error(`otp failed: ${JSON.stringify(verify.body)}`);
  const csrf = verify.body.data.csrfToken as string;
  const url = (path: string) => `/api/v1${path}`;
  return {
    agent,
    csrf,
    get: (path: string) => agent.get(url(path)),
    post: (path: string, body: object = {}) => agent.post(url(path)).set("x-csrf-token", csrf).send(body),
    put: (path: string, body: object) => agent.put(url(path)).set("x-csrf-token", csrf).send(body),
    patch: (path: string, body: object) => agent.patch(url(path)).set("x-csrf-token", csrf).send(body),
    del: (path: string) => agent.delete(url(path)).set("x-csrf-token", csrf),
    upload: (name: string, content: Buffer) => agent.post(url("/files")).set("x-csrf-token", csrf).attach("file", content, name),
  };
}
