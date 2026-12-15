/**
 * One-time import of the website's existing content, published as "Initial website import".
 * Safe to run again: a category that already holds anything is left alone.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fileTypeFromBuffer } from "file-type";
import { Prisma } from "@prisma/client";
import { audit } from "../src/lib/audit.js";
import { prisma } from "../src/lib/prisma.js";
import { contentType } from "../src/modules/content/types.js";
import { titleOf, validateData, type Data } from "../src/modules/content/validate.js";
import { saveFile } from "../src/modules/files/files.service.js";
import { syncPermissions } from "../src/modules/roles/sync.js";
import { clientRoot, readConstants } from "./clientSource.js";

const IMPORTER = "Initial website import";
const uploaded = new Map<string, string>();

/** Copies an existing website file into managed storage and returns its id. */
async function file(source: string) {
  const full = source.startsWith("/") && !source.includes(":") ? path.join(clientRoot, "public", source) : source;
  const existing = uploaded.get(full);
  if (existing) return existing;
  const content = await readFile(full);
  const detected = await fileTypeFromBuffer(content);
  if (!detected) throw new Error(`Unrecognised file: ${full}`);
  const saved = await saveFile(path.basename(full), content, detected.mime, `.${detected.ext}`, null);
  uploaded.set(full, saved.id);
  return saved.id;
}

interface Entry {
  data: Data;
  key?: string;
  draft?: boolean;
}

async function importType(typeName: string, build: () => Promise<Entry[]>) {
  const type = contentType(typeName)!;
  if (await prisma.contentItem.count({ where: { type: typeName } })) {
    console.log(`  ${type.label}: already has content, skipped`);
    return;
  }
  const entries = await build();
  // Everything is validated first and written in one transaction: a category is never half imported.
  const prepared = entries.map((entry, index) => {
    const input = { ...entry.data };
    if (type.fields.some((f) => f.key === "displayOrder")) input.displayOrder = (index + 1) * 10;
    try {
      return { entry, ...validateData(type, input, entry.key) };
    } catch (error) {
      console.error(`${type.label}: entry ${index + 1} is invalid`, (error as { fields?: unknown }).fields);
      throw error;
    }
  });
  await prisma.$transaction(
    async (tx) => {
      for (const { entry, data, files } of prepared) {
        const item = await tx.contentItem.create({ data: { type: typeName, key: entry.key ?? null, title: titleOf(type, data), sortOrder: Number(data.displayOrder ?? 0) } });
        const version = await tx.contentVersion.create({
          data: {
            itemId: item.id,
            versionNo: 1,
            operation: "CREATE",
            status: entry.draft ? "DRAFT" : "PUBLISHED",
            data: data as Prisma.InputJsonValue,
            createdByName: IMPORTER,
            publishedAt: entry.draft ? null : new Date(),
            publishedName: entry.draft ? null : IMPORTER,
            files: { create: [...new Set(files.map((f) => f.id))].map((fileId) => ({ fileId })) },
          },
        });
        if (!entry.draft) await tx.contentItem.update({ where: { id: item.id }, data: { publishedVersionId: version.id } });
      }
    },
    { timeout: 120_000 },
  );
  console.log(`  ${type.label}: imported ${entries.length}`);
}

const both = (en: string, mr = "") => ({ en, mr });

async function main() {
  await syncPermissions();
  const { translations } = await import(pathToFileURL(path.join(clientRoot, "src/locales/translations.js")).href);
  const tr = (key: string) => both(translations.en[key] ?? key, translations.mr[key] ?? "");
  const lines = (keys: string[]) => both(keys.map((k) => translations.en[k] ?? k).join("\n"), keys.map((k) => translations.mr[k] ?? k).join("\n"));

  await importType("ticker", async () => {
    const { announcements } = await readConstants("components/navigation/Header.jsx", ["announcements"]);
    return announcements.en.map((a: any, i: number) => ({ data: { message: both(a.message, announcements.mr[i]?.message), kind: a.type } }));
  });

  await importType("notice", async () => [
    {
      data: {
        title: both("Important Notice", "महत्त्वाची सूचना"),
        greeting: both("Dear Customer,", "प्रिय ग्राहकांनो,"),
        body: both(
          "You are hereby informed that as per guidelines received from Reserve Bank of India, from 1st of January 2012 Bank have to use only CTS 2010 enabled cheques for various transactions.\n\nYou are therefore requested to exchange your cheque book from your respective branche & obtain the CTS 2010 enabled cheque book. If you have issued any post dated cheque which date is greater than 31st Dec. 2012. You are requested to collect the same from your party & issue him new CTS 2010 enable cheque.",
          "भारतीय रिझर्व्ह बँकेकडून प्राप्त झालेल्या मार्गदर्शक सूचनांनुसार, १ जानेवारी २०१२ पासून बँकेने विविध व्यवहारांसाठी केवळ CTS 2010 सक्षम धनादेशांचा वापर करणे आवश्यक आहे.\n\nत्यामुळे आपणास विनंती करण्यात येते की, आपल्या संबंधित शाखेतून जुनी धनादेश पुस्तिका बदलून CTS 2010 सक्षम धनादेश पुस्तिका घ्यावी. आपण ३१ डिसेंबर २०१२ नंतरच्या तारखेचा कोणताही पुढील दिनांकाचा धनादेश दिला असल्यास, तो संबंधित व्यक्तीकडून परत घेऊन त्याऐवजी नवीन CTS 2010 सक्षम धनादेश द्यावा.",
        ),
        signatory: both("Chief Executive Officer", "मुख्य कार्यकारी अधिकारी"),
      },
    },
  ]);

  await importType("chatbot", async () => {
    const list = JSON.parse(await readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), "chatbot.json"), "utf8"));
    return list.map((data: Data) => ({ data }));
  });

  await importType("banner", async () => {
    const { builtInBanners: banners } = await readConstants("components/sections/HeroCarousel.jsx", ["builtInBanners"]);
    return Promise.all(banners.map(async (b: any) => ({ data: { name: b.name, alt: b.alt, image: await file(b.src), mobileImage: await file(b.mobileSrc) } })));
  });

  await importType("document", async () => {
    const { builtInDocuments: documents } = await readConstants("pages/Services/Downloads.jsx", ["builtInDocuments"]);
    return Promise.all(documents.map(async (d: any) => ({ data: { title: d.title, file: await file(`/documents/${d.file}`) } })));
  });

  const loanPages = [
    ["PersonalLoan", "personal-loan", "personalLoan", "personal_loan"],
    ["EducationLoan", "education-loan", "educationLoan", "education_loan"],
    ["VehicleLoan", "vehicle-loan", "vehicleLoan", "vehicle_loan"],
    ["HousingLoan", "housing-loan", "housingLoan", "housing_loan"],
    ["GoldLoan", "gold-loan", "goldLoan", "gold_loan"],
  ];
  await importType("loan_product", async () => {
    const { loanFacilities } = await readConstants("pages/Loans/LoansHome.jsx", ["loanFacilities"]);
    return Promise.all(
      loanPages.map(async ([component, slug, id, image]) => {
        // The detail list is declared inside the page component, so it is read from the source text.
        const source = await readFile(path.join(clientRoot, `src/pages/Loans/${component}.jsx`), "utf8");
        const literal = source.match(/const details = (\[[\s\S]*?\n {2}\]);/)![1];
        const details = new Function(`return ${literal}`)() as { label: string; value: string[] }[];
        const card = loanFacilities.find((f: any) => f.id === id);
        return {
          key: slug,
          data: {
            name: tr(id),
            summary: card.description,
            sections: details.map((d) => ({ label: tr(d.label), text: lines(d.value) })),
            image: await file(`/images/loans/${image}.png`),
          },
        };
      }),
    );
  });

  await importType("deposit_product", async () => {
    const read = async (component: string, names: string[]) => {
      const source = await readFile(path.join(clientRoot, `src/pages/Deposits/${component}.jsx`), "utf8");
      return Object.fromEntries(names.map((n) => [n, new Function(`return ${source.match(new RegExp(`const ${n} = (\\[[\\s\\S]*?\\]);`))![1]}`)() as string[]]));
    };
    const section = (label: string, keys: string[]) => ({ label: tr(label), text: lines(keys) });
    const savings = await read("SavingsAccount", ["features", "eligibility", "documents"]);
    const current = await read("CurrentAccount", ["features", "eligibility", "documents", "terms"]);
    const recurring = await read("RecurringAccount", ["features", "documents", "terms"]);
    const product = (slug: string, key: string, summaryKey: string, sections: unknown[]) => ({ key: slug, data: { name: tr(key), summary: tr(summaryKey), sections } });
    return [
      product("savings-account", "savingsAccount", "savingsCardDescription", [
        section("savingsFeaturesTab", savings.features),
        section("savingsEligibilityTab", ["savingsEligibilityIntroduction", ...savings.eligibility]),
        section("savingsDocumentsTab", savings.documents),
      ]),
      product("current-account", "currentAccount", "currentCardDescription", [
        section("currentFeaturesTab", current.features),
        section("currentEligibilityTab", current.eligibility),
        section("currentDocumentsTab", current.documents),
        section("currentTermsTab", current.terms),
      ]),
      product("recurring-account", "recurringAccount", "recurringCardDescription", [
        section("recurringFeaturesTab", recurring.features),
        section("recurringDocumentsTab", recurring.documents),
        section("recurringTermsTab", recurring.terms),
      ]),
      product("term-deposit", "termDeposit", "termCardDescription", []),
    ];
  });

  await importType("interest_rate", async () => {
    const { builtInRates: loanRates } = await readConstants("pages/Loans/InterestRates.jsx", ["builtInRates"]);
    return loanRates.map((r: any) => ({ data: { name: both(r.name, r.mr), rate: r.rate, method: r.method } }));
  });

  const { demoBranches, demoAtms } = await readConstants("data/locatorDemoData.js", ["demoBranches", "demoAtms"]);
  const location = (x: any) => ({ latitude: x.latitude ?? null, longitude: x.longitude ?? null, googleMapsUrl: x.googleMapsUrl ?? "" });

  // The website shows the current selection. The rest of the full lists wait as drafts for review.
  await importType("branch", async () => {
    const { branches } = await readConstants("data/branchData.js", ["branches"]);
    const text = (v: any) => (typeof v === "string" ? both(v) : v);
    const shape = (b: any, extra: object) => ({ name: text(b.name), address: text(b.address), phone: b.phone ?? "", ifsc: b.ifsc, branchCode: b.branchCode, ...extra });
    const shown = new Set(demoBranches.map((b: any) => b.ifsc));
    return [
      ...demoBranches.map((b: any) => ({ data: shape(b, location(b)) })),
      ...branches.filter((b: any) => !shown.has(b.ifsc)).map((b: any) => ({ data: shape(b, {}), draft: true })),
    ];
  });
  await importType("atm", async () => {
    const { atms } = await readConstants("data/atmData.js", ["atms"]);
    const norm = (s: string) => s.trim().toLowerCase();
    const shown = new Set(demoAtms.map((a: any) => norm(a.name.en)));
    return [
      ...demoAtms.map((a: any) => ({ data: { name: a.name, address: a.address, ...location(a) } })),
      ...atms.filter((a: any) => !shown.has(norm(a.name))).map((a: any) => ({ data: { name: both(a.name), address: both(a.address) }, draft: true })),
    ];
  });

  await importType("leader", async () => {
    const { leadershipContent } = await readConstants("data/homeContent.js", ["leadershipContent"]);
    return Promise.all(
      leadershipContent.en.officials.map(async (o: any, i: number) => ({
        data: { name: both(o.name, leadershipContent.mr.officials[i].name), designation: both(o.designation, leadershipContent.mr.officials[i].designation), photo: await file(o.image) },
      })),
    );
  });

  await importType("board_member", async () => {
    const source = await readFile(path.join(clientRoot, "src/pages/About/Board.jsx"), "utf8");
    const images = new Map([...source.matchAll(/^import (\w+) from "(\.\.\/\.\.\/assets\/[^"]+)";/gm)].map((m) => [m[1], path.join(clientRoot, "src/pages/About", m[2])]));
    const { directors, deputyCEOs } = await readConstants("pages/About/Board.jsx", ["directors", "deputyCEOs"]);
    const member = async (nameKey: string, group: string, photo: string) => ({ data: { name: tr(nameKey), group, photo: await file(photo) } });
    return Promise.all([
      member("aboutBoardChairmanName", "chairman", images.get("arunBaluPatil")!),
      member("aboutBoardViceChairmanName", "vice_chairman", images.get("bhagyashreeNileshBhoir")!),
      ...directors.map((d: any) => member(d.nameKey, "director", d.image)),
      member("aboutBoardCeoName", "ceo", images.get("shrikantPatare")!),
      ...deputyCEOs.map((d: any) => member(d.nameKey, "deputy_ceo", d.image)),
    ]);
  });

  await importType("gallery_photo", async () => {
    const { builtInImages: galleryImages } = await readConstants("pages/About/PhotoGallery.jsx", ["builtInImages"]);
    return Promise.all(galleryImages.map(async (src: string, i: number) => ({ data: { caption: `Photograph ${i + 1}`, image: await file(src) } })));
  });

  await importType("award", async () => {
    const { builtInAwards: awards } = await readConstants("pages/ReachUs/Awards.jsx", ["builtInAwards"]);
    return Promise.all(awards.map(async (a: any) => ({ data: { name: tr(a.nameKey), image: await file(a.image) } })));
  });

  await importType("department", async () => {
    const { departmentRows } = await readConstants("pages/ReachUs/HeadOffice.jsx", ["departmentRows"]);
    return departmentRows.map((r: any) => ({ data: { department: tr(r.department), head: r.head === "—" ? both("") : tr(r.head), phone: r.phone } }));
  });

  await importType("quick_link", async () => {
    const { quickLinkGroups } = await readConstants("components/sections/QuickLinks.jsx", ["quickLinkGroups"]);
    const entries: Entry[] = [];
    for (const [g, group] of quickLinkGroups.en.entries()) {
      for (const [i, link] of group.links.entries()) {
        const label = both(link.label, quickLinkGroups.mr[g]?.links[i]?.label);
        const isPdf = link.type === "pdf";
        entries.push({ data: { label, group: String(g), url: isPdf ? "" : link.url, file: isPdf ? await file(link.url) : null } });
      }
    }
    return entries;
  });

  await audit(null, { action: "CONTENT_IMPORTED", module: "content", summary: "Initial website content import completed" });
}

await main();
await prisma.$disconnect();
