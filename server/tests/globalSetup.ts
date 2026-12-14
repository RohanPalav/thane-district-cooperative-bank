import { execSync } from "node:child_process";
import { rm } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import type { TestProject } from "vitest/node";

export default async function setup(project: TestProject) {
  const env = project.config.env as Record<string, string>;
  const options = { env: { ...process.env, DATABASE_URL: env.DATABASE_URL }, stdio: "pipe" as const };
  execSync("npx prisma migrate deploy", options);
  execSync("npx prisma db execute --file prisma/harden.sql --schema prisma/schema.prisma", options);
  return async () => {
    const name = new URL(env.DATABASE_URL).pathname.slice(1);
    if (!/^tdcc_test_\d+$/.test(name)) return;
    const client = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
    await client.$executeRawUnsafe(`DROP DATABASE \`${name}\``);
    await client.$disconnect();
    await rm(env.STORAGE_DIR, { recursive: true, force: true });
  };
}
