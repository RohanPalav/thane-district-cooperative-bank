import { prisma, type Db } from "./prisma.js";

export interface NotifyInput {
  type: string;
  title: string;
  body: string;
  link?: string;
  requiredPermission?: string;
  targetAdminId?: number;
}

export async function notify(input: NotifyInput, db: Db = prisma) {
  await db.notification.create({
    data: { ...input, title: input.title.slice(0, 160), body: input.body.slice(0, 500) },
  });
}
