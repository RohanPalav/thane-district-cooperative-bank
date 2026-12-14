import { z } from "zod";
import { badRequest } from "./errors.js";

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join(".") || "form"] ??= issue.message;
  throw badRequest("Please correct the highlighted fields.", fields);
}

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const idParam = (value: unknown) => parse(z.coerce.number().int().positive(), value);

export function paged<T>(data: T[], total: number, page: number, pageSize: number) {
  return { data, meta: { total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) } };
}
