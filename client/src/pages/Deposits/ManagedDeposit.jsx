import { useState } from "react";
import { useLocation } from "react-router-dom";
import { CalendarDays, CircleArrowRight, FileText, Landmark, PiggyBank, Wallet } from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import { translations } from "../../locales/translations";
import { withDocumentsTab } from "../../utils/documentsText";
import { pickText, useManaged } from "../../context/PublicContent";
import DepositSubpageLayout from "../../components/deposit/DepositSubpageLayout";

// Presentation the original pages have around their lists. The wording is editable under "Website wording".
const pageExtras = {
  "savings-account": { Icon: PiggyBank, leadLine: "savingsEligibilityTab" },
  "current-account": { Icon: Wallet, tabIntro: { currentEligibilityTab: "currentEligibilityIntroduction" }, headings: { currentTermsTab: "currentTermsHeading" } },
  "recurring-account": { Icon: CalendarDays, pageIntro: "recurringIntroduction" },
};

/** A deposit page drawn from the product published by the bank's staff. */
export default function ManagedDeposit({ children }) {
  const { language, t } = useLanguage();
  const { pathname } = useLocation();
  const slug = pathname.split("/").filter(Boolean).at(-1);
  const products = useManaged("deposit_product");
  const product = products?.find((p) => p.key === slug);
  const [active, setActive] = useState(0);

  // A hand-built page stays in place until there are managed tabs to show instead.
  if (children && !product?.sections.length) return children;

  const extras = pageExtras[slug] ?? {};
  const sections = withDocumentsTab(product?.sections ?? [], slug.split("-")[0]);
  const index = active < sections.length ? active : 0;
  const section = sections[index];
  const title = product ? pickText(product.name, language) : products?.length === 0 ? "" : t("pageNotFound");

  let lines = section ? pickText(section.text, language).split("\n").filter(Boolean) : [];
  // The extras belong to a tab by its name, so a Documents tab placed between the others changes nothing.
  const named = (table) => Object.entries(table ?? {}).find(([tabKey]) => section?.label?.en === translations.en[tabKey])?.[1];
  let intro = named(extras.tabIntro) ? t(named(extras.tabIntro)) : "";
  if (extras.leadLine && section?.label?.en === translations.en[extras.leadLine]) [intro, ...lines] = lines;
  const heading = named(extras.headings) ? t(named(extras.headings)) : pickText(section?.label, language);
  const summary = !extras.Icon && product ? pickText(product.summary, language) : "";

  const tabs = sections.length > 0 && (
    <div className="mt-8 flex w-full flex-col gap-2">
      {sections.map((entry, i) => (
        <button
          key={i}
          type="button"
          onClick={() => setActive(i)}
          className={`relative rounded-xl px-5 py-4 text-center font-semibold transition-all duration-300 ${
            index === i ? "bg-white text-[#173E70] shadow-[0_5px_18px_rgba(23,62,112,0.07)]" : "text-[#687585] hover:bg-white/60 hover:text-[#25845d]"
          }`}
        >
          {pickText(entry.label, language)}
          {index === i && <span className="absolute bottom-0 left-1/2 h-[3px] w-10 -translate-x-1/2 rounded-full bg-[#25845d]" />}
        </button>
      ))}
    </div>
  );

  return (
    <DepositSubpageLayout Icon={extras.Icon ?? Landmark} title={title} sidebarNavigation={tabs}>
      <section className="min-w-0 rounded-2xl border border-[#E7ECE9] bg-white/90 p-6 shadow-[0_5px_20px_rgba(23,62,112,0.045)] backdrop-blur-sm sm:p-8 lg:p-10">
        {extras.pageIntro && <p className="mb-8 text-base font-medium leading-8 text-[#465568]">{t(extras.pageIntro)}</p>}
        {summary && <p className="mb-8 text-base font-medium leading-8 text-[#465568]">{summary}</p>}

        <div className="mb-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#25845d]">{title}</p>
          {heading && <h2 className="mt-3 text-2xl font-bold text-[#173E70] sm:text-3xl">{heading}</h2>}
          <div className="mt-4 h-[3px] w-12 rounded-full bg-[#25845d]" />
        </div>

        {intro && <p className="mb-6 text-base font-medium leading-7 text-[#465568]">{intro}</p>}

        <ul className={`grid gap-x-8 gap-y-5 ${index === 0 ? "md:grid-cols-2" : "grid-cols-1"}`}>
          {lines.map((line, i) => (
            <li key={i} className="group flex items-start gap-3 text-sm font-medium leading-7 text-[#465568] sm:text-base">
              <CircleArrowRight size={19} className="mt-1 shrink-0 text-[#25845d] transition-transform duration-300 group-hover:translate-x-1" />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        {product?.document && (
          <a href={product.document} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[#173E70] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#25845d]">
            <FileText size={17} />
            {language === "mr" ? "पीडीएफ उघडा" : "Download PDF"}
          </a>
        )}
      </section>
    </DepositSubpageLayout>
  );
}
