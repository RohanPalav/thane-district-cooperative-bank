import type { NextFunction, Request, Response } from "express";
import { MulterError } from "multer";
import { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  let status = 500;
  let body: { code: string; message: string; fields?: Record<string, string> } = {
    code: "INTERNAL_ERROR",
    message: "Something went wrong. Please try again.",
  };
  if (error instanceof AppError) {
    status = error.status;
    body = { code: error.code, message: error.message, fields: error.fields };
  } else if (error instanceof MulterError) {
    status = 400;
    body = { code: "UPLOAD_ERROR", message: error.code === "LIMIT_FILE_SIZE" ? "The file is too large." : "The upload could not be processed." };
  } else if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
    status = 409;
    body = { code: "CONFLICT", message: error.code === "P2002" ? "A record with these details already exists." : "Someone else changed this at the same time. Please try again." };
  } else if (typeof error === "object" && error && "type" in error && String(error.type).startsWith("entity.")) {
    status = 400;
    body = { code: "BAD_REQUEST", message: "The request could not be read." };
  } else if (env.NODE_ENV !== "test") {
    // Full detail stays in the server log only. Request bodies are never logged.
    console.error(new Date().toISOString(), req.method, req.path, error);
  }
  res.status(status).json({ error: body });
}
