import { translations } from "../locales/translations";

/** The built-in "documents required" wording for a page, as one English and Marathi pair of lines. */
export function builtInDocumentLines(prefix) {
  const keys = [];
  for (let n = 1; translations.en[`${prefix}Document${n}`]; n++) keys.push(`${prefix}Document${n}`);
  const join = (language) => keys.map((key) => translations[language][key] ?? translations.en[key]).join("\n");
  return keys.length ? { en: join("en"), mr: join("mr") } : null;
}

const pair = (key) => ({ en: translations.en[key], mr: translations.mr[key] });
const hasLabel = (sections, key) => sections.some((s) => s.label?.en === translations.en[key]);

/**
 * Pages already imported before the documents were written still show them: when the published tabs
 * have no Documents tab, the built-in one is added after Eligibility (or after the first tab).
 */
export function withDocumentsTab(sections, prefix) {
  const tabKey = `${prefix}DocumentsTab`;
  const text = builtInDocumentLines(prefix);
  if (!sections.length || !text || hasLabel(sections, tabKey)) return sections;
  const eligibility = sections.findIndex((s) => s.label?.en === translations.en[`${prefix}EligibilityTab`]);
  const at = eligibility >= 0 ? eligibility + 1 : 1;
  return [...sections.slice(0, at), { label: pair(tabKey), text }, ...sections.slice(at)];
}

/** The same for a loan page, where Documents is one more row in the details. */
export function withDocumentsRow(rows, titleKey) {
  const labelKey = `${titleKey}Documents`;
  const text = builtInDocumentLines(titleKey);
  if (!rows.length || !text || hasLabel(rows, labelKey)) return rows;
  return [...rows, { label: pair(labelKey), text }];
}
