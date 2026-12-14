import { badRequest } from "../../lib/errors.js";
import type { ContentType, Field } from "./types.js";

export type Data = Record<string, unknown>;
export interface FileRef {
  id: string;
  kind: "image" | "pdf";
  field: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Site paths or https addresses only, which rules out javascript: and data: links.
const LINK = /^(\/(?![/\\])[^\s]*|https:\/\/[^\s]+|tel:[0-9+ -]+|mailto:[^\s@]+@[^\s@]+)$/i;

// Board portraits and similar slots that may hold either kind, keyed by the slot's path.
export const slotKind = (key: string | null | undefined) => (key?.startsWith("/images/") ? "image" : "pdf");

export function validateData(type: ContentType, input: unknown, key?: string | null) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw badRequest("Content is missing.");
  const source = input as Data;
  const data: Data = {};
  const files: FileRef[] = [];
  const errors: Record<string, string> = {};

  const unknown = Object.keys(source).filter((k) => !type.fields.some((f) => f.key === k));
  if (unknown.length) throw badRequest(`Unknown field: ${unknown[0]}`);

  const str = (value: unknown, field: Field, path: string, required: boolean) => {
    const text = typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
    const max = field.max ?? (field.kind === "textarea" ? 5000 : field.kind === "link" ? 2000 : 255);
    if (!text && required) errors[path] = `${field.label} is required.`;
    if (text.length > max) errors[path] = `${field.label} is too long (maximum ${max} characters).`;
    return text;
  };

  for (const field of type.fields) {
    const raw = source[field.key];
    const empty = raw === undefined || raw === null || raw === "";

    if (field.kind === "sections") {
      const list = Array.isArray(raw) ? raw : [];
      if (list.length > 30) errors[field.key] = "Too many sections.";
      if (!list.length && field.required) errors[field.key] = "Add at least one section.";
      data[field.key] = list.slice(0, 30).map((entry, i) => {
        const section = (entry ?? {}) as { label?: Data; text?: Data };
        const pair = (part: Data | undefined, name: string, max: number) => ({
          en: str(part?.en, { key: name, label: name, kind: "textarea", max }, `${field.key}.${i}.${name}.en`, true),
          mr: str(part?.mr, { key: name, label: name, kind: "textarea", max }, `${field.key}.${i}.${name}.mr`, false),
        });
        return { label: pair(section.label, "Heading", 120), text: pair(section.text, "Points", 5000) };
      });
    } else if (field.bilingual) {
      const value = (raw ?? {}) as Data;
      data[field.key] = {
        en: str(value.en, field, `${field.key}.en`, !!field.required),
        mr: str(value.mr, field, `${field.key}.mr`, false),
      };
    } else if (field.kind === "number") {
      if (empty) data[field.key] = null;
      else {
        const n = Number(raw);
        const limit = field.key === "latitude" ? 90 : field.key === "longitude" ? 180 : 1_000_000;
        if (!Number.isFinite(n) || Math.abs(n) > limit) errors[field.key] = `${field.label} is not a valid number.`;
        data[field.key] = field.key === "displayOrder" ? Math.trunc(n) : n;
      }
    } else if (field.kind === "image" || field.kind === "pdf") {
      // A website file slot decides for itself whether it takes a picture or a PDF.
      const kind = type.type === "site_file" ? slotKind(key) : field.kind;
      if (empty) {
        data[field.key] = null;
        if (field.required) errors[field.key] = `${field.label} is required.`;
      } else if (typeof raw !== "string" || !UUID.test(raw)) {
        errors[field.key] = "Upload the file again.";
      } else {
        data[field.key] = raw;
        files.push({ id: raw, kind, field: field.key });
      }
    } else {
      const text = str(raw, field, field.key, !!field.required);
      if (text && field.kind === "select" && !field.options!.some((o) => o.value === text)) errors[field.key] = `Choose a ${field.label.toLowerCase()}.`;
      if (text && field.kind === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(text)))) errors[field.key] = "Enter a valid date.";
      if (text && field.kind === "link" && !LINK.test(text)) errors[field.key] = "Enter a page such as /loans or an address starting with https://";
      data[field.key] = text;
    }
  }

  if (data.startDate && data.endDate && String(data.endDate) < String(data.startDate)) errors.endDate = "The end date is before the start date.";
  if (type.type === "quick_link" && !data.url && !data.file) errors.url = "Enter a page or address, or attach a PDF.";
  if (Object.keys(errors).length) throw badRequest("Please correct the highlighted fields.", errors);
  return { data, files };
}

export function titleOf(type: ContentType, data: Data) {
  const value = data[type.titleField];
  const text = typeof value === "string" ? value : ((value as { en?: string } | undefined)?.en ?? "");
  return (text || type.singular).slice(0, 255);
}

export const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
