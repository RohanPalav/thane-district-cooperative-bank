import "dotenv/config";
import path from "node:path";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "demo", "production"]).default("production"),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().min(1),
  DATA_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes, base64 encoded"),
  OTP_PROVIDER: z.enum(["fixed", "sms"]).default("sms"),
  FIXED_OTP: z.string().regex(/^\d{6}$/).optional(),
  STORAGE_DIR: z.string().default("./storage"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(25),
  ALLOWED_ORIGINS: z.string().default(""),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // A session lasts until sign-out. These cover a closed tab, and a browser that vanished without saying so.
  SESSION_CLOSE_GRACE_MINUTES: z.coerce.number().positive().default(2),
  SESSION_ABANDONED_DAYS: z.coerce.number().positive().default(7),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv): Env {
  const env = schema.parse(source);
  // The fixed OTP must never become a production bypass.
  if (env.OTP_PROVIDER === "fixed") {
    if (env.NODE_ENV === "production") {
      throw new Error("OTP_PROVIDER=fixed is not allowed when NODE_ENV=production");
    }
    if (!env.FIXED_OTP) throw new Error("FIXED_OTP is required when OTP_PROVIDER=fixed");
  } else {
    throw new Error(
      "OTP_PROVIDER=sms: no SMS provider is implemented yet. See docs/AUTHENTICATION.md.",
    );
  }
  return env;
}

export const env = loadEnv(process.env);
export const isProduction = env.NODE_ENV === "production";
export const storageDir = path.resolve(env.STORAGE_DIR);
export const allowedOrigins = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
