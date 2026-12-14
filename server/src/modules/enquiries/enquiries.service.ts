import { randomBytes } from "node:crypto";
import type { Request } from "express";
import { z } from "zod";
import { audit } from "../../lib/audit.js";
import { encrypt } from "../../lib/crypto.js";
import { istDay } from "../../lib/dates.js";
import { notify } from "../../lib/notify.js";
import { prisma } from "../../lib/prisma.js";

const email = z.string().trim().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address.");
const name = z.string().trim().min(2, "Enter your name.").max(100);
const mobile = z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number.");
const reference = z.string().trim().regex(/^[A-Za-z0-9/-]{4,30}$/, "Enter 4 to 30 letters or numbers.");
const common = { language: z.enum(["en", "mr"]).default("en"), website: z.string().max(200).default("") };

export const submissionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("CALLBACK"), name, mobile, message: z.string().trim().max(1000).default(""), ...common }),
  z.strictObject({ type: z.literal("CONTACT"), name, mobile, email, message: z.string().trim().min(1, "Enter your message.").max(4000), ...common }),
  z.strictObject({
    type: z.literal("SERVICE_REGISTRATION"),
    name,
    customerNumber: reference,
    accountNumber: reference,
    serviceType: z.enum(["Internet Banking", "Mobile Banking", "SMS Banking", "mPassbook"], "Select a service."),
    ...common,
  }),
]);

const typeLabels = { CALLBACK: "call-back request", CONTACT: "contact enquiry", SERVICE_REGISTRATION: "service registration request" } as const;

export async function submitEnquiry(req: Request, input: z.infer<typeof submissionSchema>) {
  const ref = `ENQ-${istDay(new Date()).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
  // A filled honeypot field means an automated form filler: answer normally, store nothing.
  if (input.website) return { reference: ref };
  const secret =
    input.type === "SERVICE_REGISTRATION"
      ? { customerNumberEnc: encrypt(input.customerNumber), accountNumberEnc: encrypt(input.accountNumber), accountLast4: input.accountNumber.slice(-4) }
      : {};
  await prisma.$transaction(async (tx) => {
    const row = await tx.enquiry.create({
      data: {
        reference: ref,
        type: input.type,
        name: input.name,
        language: input.language,
        ip: req.ip?.slice(0, 64),
        mobile: "mobile" in input ? input.mobile : null,
        email: "email" in input ? input.email : null,
        message: ("message" in input && input.message) || null,
        serviceType: "serviceType" in input ? input.serviceType : null,
        ...secret,
      },
    });
    await tx.enquiryEvent.create({ data: { enquiryId: row.id, toStatus: "NEW", actorName: "Website visitor" } });
    await notify({ type: "ENQUIRY", title: "New enquiry received", body: `${ref}: ${typeLabels[input.type]} from the website.`, link: `/admin/enquiries/${row.id}`, requiredPermission: "enquiries.view" }, tx);
    await audit(req, { action: "ENQUIRY_RECEIVED", module: "enquiries", recordId: row.id, summary: `Enquiry ${ref} submitted on the website`, actor: { id: null, name: "Website visitor" } }, tx);
  });
  return { reference: ref };
}
