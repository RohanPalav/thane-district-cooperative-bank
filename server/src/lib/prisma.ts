import { PrismaClient, Prisma } from "@prisma/client";

export const prisma = new PrismaClient();
/** Either the client or an open transaction. */
export type Db = PrismaClient | Prisma.TransactionClient;
