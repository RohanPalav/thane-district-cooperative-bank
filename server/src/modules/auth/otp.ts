import { env } from "../../config/env.js";

/**
 * Delivery and generation of one-time passwords. An SMS provider implements this interface:
 * generate a random code in issue(), send it to the administrator's mobile and return it.
 */
export interface OtpProvider {
  issue(admin: { id: number; mobile: string | null }): Promise<string>;
}

/** Development and demo only; config/env.ts refuses to start with it in production. */
class FixedOtpProvider implements OtpProvider {
  async issue() {
    return env.FIXED_OTP!;
  }
}

export const otpProvider: OtpProvider = new FixedOtpProvider();
