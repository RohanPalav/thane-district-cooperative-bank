/**
 * Registry of every editable kind of website content. Validation, permissions and the admin
 * forms are all derived from it, so a new category is added here and nowhere else on the server.
 */
export type FieldKind = "text" | "textarea" | "select" | "number" | "date" | "image" | "pdf" | "link" | "sections";

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  /** Stored as { en, mr }. Marathi is optional and falls back to English. */
  bilingual?: boolean;
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
  max?: number;
}

export interface ContentType {
  type: string;
  label: string;
  singular: string;
  description: string;
  fields: Field[];
  titleField: string;
  /** "slug": key generated from the title. "provided": the client names a fixed slot. */
  keyed?: "slug" | "provided";
  keyOptions?: { value: string; label: string }[];
  /** For keyed "provided" types: removing the item returns the website to its built-in original. */
  archiveLabel?: string;
}

const select = (...values: string[]) => values.map((v) => ({ value: v, label: v }));
const order: Field = { key: "displayOrder", label: "Position in list", kind: "number", help: "Lower numbers appear first." };
const startDate: Field = { key: "startDate", label: "Show from", kind: "date", help: "Leave empty to show immediately." };
const endDate: Field = { key: "endDate", label: "Show until", kind: "date", help: "Leave empty to show until archived." };
const bi = (key: string, label: string, kind: FieldKind = "text", required = true, extra: Partial<Field> = {}): Field => ({
  key,
  label,
  kind,
  bilingual: true,
  required,
  ...extra,
});

const locationFields: Field[] = [
  { key: "latitude", label: "Map latitude", kind: "number", help: "Without latitude and longitude the location is listed but has no map pin." },
  { key: "longitude", label: "Map longitude", kind: "number" },
  { key: "googleMapsUrl", label: "Google Maps link", kind: "link" },
  order,
];

export const contentTypes: ContentType[] = [
  {
    type: "ticker",
    label: "News and announcements",
    singular: "announcement",
    description: "Scrolling news line at the top of every page.",
    titleField: "message",
    fields: [
      bi("message", "Headline", "text", true, { max: 300 }),
      { key: "kind", label: "Type", kind: "select", required: true, options: [{ value: "normal", label: "News" }, { value: "security", label: "Security alert" }] },
      bi("details", "Full description", "textarea", false, { help: "If filled, the headline opens this text on the Important Notice page." }),
      { key: "image", label: "Picture", kind: "image" },
      startDate,
      endDate,
      order,
    ],
  },
  {
    type: "notice",
    label: "Notices",
    singular: "notice",
    description: "Notices shown on the Important Notice page.",
    titleField: "title",
    fields: [
      bi("title", "Title"),
      bi("greeting", "Greeting", "text", false),
      bi("body", "Notice text", "textarea", true, { max: 10000, help: "Leave a blank line between paragraphs." }),
      bi("signatory", "Signed by (designation)", "text", false),
      { key: "attachment", label: "Attached PDF", kind: "pdf" },
      startDate,
      endDate,
      order,
    ],
  },
  {
    type: "chatbot",
    label: "Chatbot",
    singular: "question",
    description: "Questions and answers in the website assistant.",
    titleField: "question",
    fields: [
      bi("question", "Question", "text", true, { max: 200 }),
      bi("answer", "Answer", "textarea", true, { help: "Blank line between paragraphs. Start a line with - for a bullet. Write [words](/page) to link to a page." }),
      bi("linkLabel", "Button text", "text", false),
      { key: "linkPath", label: "Button opens", kind: "link", help: "For example /loans" },
      order,
    ],
  },
  {
    type: "banner",
    label: "Homepage banners",
    singular: "banner",
    description: "Large sliding pictures on the home page.",
    titleField: "name",
    fields: [
      { key: "name", label: "Banner name", kind: "text", required: true },
      { key: "alt", label: "Description for screen readers", kind: "text", required: true },
      { key: "image", label: "Picture for computers (wide, 3:1)", kind: "image", required: true },
      { key: "mobileImage", label: "Picture for phones (tall)", kind: "image", required: true },
      { key: "link", label: "Opens when clicked", kind: "link" },
      order,
    ],
  },
  {
    type: "document",
    label: "Downloads and documents",
    singular: "document",
    description: "PDF files listed on the Downloads page.",
    titleField: "title",
    fields: [bi("title", "Title"), bi("description", "Short description", "text", false), { key: "file", label: "PDF file", kind: "pdf", required: true }, order],
  },
  {
    type: "site_file",
    label: "Website files and pictures",
    singular: "file",
    description: "Replace a PDF or picture already linked from the website.",
    titleField: "title",
    keyed: "provided",
    archiveLabel: "Restore the original file",
    keyOptions: [
      ["/documents/TermDeposit_InterestRate.pdf", "Term deposit interest rates (PDF)"],
      ["/documents/Grahak_Takrar_Nivaran_officer.pdf", "Grievance redressal officer (PDF)"],
      ["/documents/valuar_circular.pdf", "Valuer circular (PDF)"],
      ["/documents/saraf.pdf", "Saraf list (PDF)"],
      ["/documents/Legal_firm.pdf", "Legal firms (PDF)"],
      ["/documents/CyberSecurityAwarness.pdf", "Cyber security awareness (PDF)"],
      ["/documents/TDCC-Mobile-Banking.pdf", "Mobile banking guide (PDF)"],
      ["/documents/PPS_General_Guidlines.pdf", "Positive Pay guidelines (PDF)"],
      ["/documents/PPS-Form.pdf", "Positive Pay form (PDF)"],
      ["/images/head-office.jpg", "Head office photograph"],
    ].map(([value, label]) => ({ value, label })),
    fields: [{ key: "title", label: "Name of this file", kind: "text", required: true }, { key: "file", label: "New file", kind: "pdf", required: true }],
  },
  {
    type: "loan_product",
    label: "Loan products",
    singular: "loan product",
    description: "Loan pages and their details.",
    titleField: "name",
    keyed: "slug",
    fields: [
      bi("name", "Loan name"),
      bi("summary", "Short summary", "textarea", false),
      { key: "sections", label: "Details", kind: "sections", bilingual: true, help: "For example Purpose, Eligibility, Margin. One point per line." },
      { key: "image", label: "Picture", kind: "image" },
      { key: "document", label: "Brochure or form (PDF)", kind: "pdf" },
      order,
    ],
  },
  {
    type: "deposit_product",
    label: "Deposit products",
    singular: "deposit product",
    description: "Deposit account pages.",
    titleField: "name",
    keyed: "slug",
    fields: [
      bi("name", "Account name"),
      bi("summary", "Short summary", "textarea", false),
      { key: "sections", label: "Tabs", kind: "sections", bilingual: true, help: "For example Features, Eligibility. One point per line. The term deposit page keeps its own layout while this is empty." },
      { key: "document", label: "Brochure or form (PDF)", kind: "pdf" },
      order,
    ],
  },
  {
    type: "interest_rate",
    label: "Loan interest rates",
    singular: "interest rate",
    description: "Table on the Interest Rates page.",
    titleField: "name",
    fields: [
      bi("name", "Loan type"),
      { key: "rate", label: "Rate of interest", kind: "text", required: true, max: 20, help: "For example 9.75%" },
      { key: "method", label: "Calculation", kind: "select", required: true, options: select("E.M.I.", "Simple Interest") },
      order,
    ],
  },
  {
    type: "branch",
    label: "Branches",
    singular: "branch",
    description: "Branch locator.",
    titleField: "name",
    fields: [
      { key: "name", label: "Branch name", kind: "text", required: true },
      { key: "address", label: "Address", kind: "textarea", required: true },
      { key: "phone", label: "Phone", kind: "text", max: 120 },
      { key: "ifsc", label: "IFSC code", kind: "text", required: true, max: 11 },
      { key: "branchCode", label: "Branch code", kind: "text", required: true, max: 10 },
      ...locationFields,
    ],
  },
  {
    type: "atm",
    label: "ATMs",
    singular: "ATM",
    description: "ATM locator.",
    titleField: "name",
    fields: [{ key: "name", label: "ATM name", kind: "text", required: true }, { key: "address", label: "Address", kind: "textarea", required: true }, { key: "phone", label: "Contact phone", kind: "text", max: 120 }, ...locationFields],
  },
  {
    type: "leader",
    label: "Home page leadership",
    singular: "leader",
    description: "The leadership cards on the home page.",
    titleField: "name",
    fields: [{ key: "name", label: "Name", kind: "text", required: true }, bi("designation", "Designation"), { key: "photo", label: "Photograph", kind: "image", required: true }, order],
  },
  {
    type: "board_member",
    label: "Board and management",
    singular: "member",
    description: "Board page: chairman, directors and officers.",
    titleField: "name",
    fields: [
      bi("name", "Name"),
      {
        key: "group",
        label: "Section",
        kind: "select",
        required: true,
        options: [
          { value: "chairman", label: "Chairman" },
          { value: "vice_chairman", label: "Vice Chairman" },
          { value: "director", label: "Director" },
          { value: "ceo", label: "Chief Executive Officer" },
          { value: "deputy_ceo", label: "Deputy CEO" },
        ],
      },
      { key: "photo", label: "Photograph", kind: "image", required: true },
      order,
    ],
  },
  {
    type: "gallery_photo",
    label: "Photo gallery",
    singular: "photograph",
    description: "Pictures on the Photo Gallery page.",
    titleField: "caption",
    fields: [{ key: "caption", label: "Caption", kind: "text", required: true }, { key: "image", label: "Photograph", kind: "image", required: true }, order],
  },
  {
    type: "award",
    label: "Awards",
    singular: "award",
    description: "Awards page.",
    titleField: "name",
    fields: [bi("name", "Award name"), { key: "image", label: "Photograph", kind: "image", required: true }, order],
  },
  {
    type: "department",
    label: "Head office directory",
    singular: "department entry",
    description: "Department phone list on the Head Office page.",
    titleField: "department",
    fields: [bi("department", "Department"), bi("head", "Officer", "text", false), { key: "phone", label: "Phone", kind: "text", required: true, max: 40 }, order],
  },
  {
    type: "quick_link",
    label: "Home page quick links",
    singular: "link",
    description: "Link cards under \"How can we help you today?\".",
    titleField: "label",
    fields: [
      bi("label", "Link text"),
      { key: "group", label: "Column", kind: "select", required: true, options: [{ value: "0", label: "First column" }, { value: "1", label: "Second column" }, { value: "2", label: "Third column" }] },
      { key: "url", label: "Opens (page or web address)", kind: "link" },
      { key: "file", label: "Or opens this PDF", kind: "pdf" },
      order,
    ],
  },
  {
    type: "website_text",
    label: "Other website wording",
    singular: "wording",
    description: "Headings, paragraphs and labels across the website, in English and Marathi.",
    titleField: "label",
    keyed: "provided",
    archiveLabel: "Restore the original wording",
    fields: [{ key: "label", label: "What this is", kind: "text", required: true }, bi("text", "Wording", "textarea", true, { max: 10000 })],
  },
];

export const contentType = (type: string) => contentTypes.find((t) => t.type === type);
