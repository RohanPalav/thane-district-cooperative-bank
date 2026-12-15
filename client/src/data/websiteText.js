// Every piece of fixed wording that staff can change from "Website wording".
import { translations } from "../locales/translations";
import { welcomeContent, leadershipContent } from "./homeContent";

// Wording that now comes from its own managed category is not offered here a second time.
const managedElsewhere = [
  /^reachAwardsAward\d+$/,
  /^(savings|current|recurring)(Feature(?!sTab)|Eligibility(?!Introduction|Tab)|Term(?!sTab|sHeading))[A-Z]/,
  /^(savings|current|recurring)Document\d+$/,
  /^(personal|education|vehicle|housing|gold)Loan[A-Z]/,
  /^aboutBoard(?!.*(Title|Eyebrow|Heading|Description|Designation))[A-Z]/,
  /^headOffice(Account|IndividualLoan|Purchase|CEO|DeputyCEO|Investment|Admin|Treasury|ViceChairman|Phone\d+|AnandBhoir|PrabhakarMhatre|NavnitPaste|PramodTare|SantoshMhatre|RajendraBhere)$/,
];

const groups = [
  [/^home|^welcome/, "Home page"],
  [/^about|^board|^photo/, "About the bank"],
  [/^deposit|^savings|^current|^recurring|^term/, "Deposits"],
  [/^loan|^personal|^education|^vehicle|^housing|^gold|^interest/, "Loans"],
  [/^services|^digital|^emi|^privacy/, "Services"],
  [/^atm|^branch/, "Branch and ATM pages"],
  [/^reach|^head|^contact|^register|^form/, "Reach us and forms"],
];
const groupOf = (key) => groups.find(([pattern]) => pattern.test(key))?.[1] ?? "General";

const both = (key, path) => {
  const get = (source) => path.reduce((value, part) => value?.[part], source) ?? "";
  return { key, en: get(welcomeContent.en), mr: get(welcomeContent.mr) };
};

const homeEntries = [
  ...["eyebrow", "heading", "introduction", "objectivesHeading", "objectivesDescription", "formTitle", "formDescription", "successTitle", "successDescription"].map((name) =>
    both(`home.welcome.${name}`, [name]),
  ),
  ...welcomeContent.en.objectives.flatMap((_, i) => [both(`home.objectives.${i}.title`, ["objectives", i, "title"]), both(`home.objectives.${i}.description`, ["objectives", i, "description"])]),
  ...["eyebrow", "heading", "description"].map((name) => ({ key: `home.leadership.${name}`, en: leadershipContent.en[name], mr: leadershipContent.mr[name] })),
];

export const localText = [
  ["footer.debitCard", "Footer: debit card message"],
  ["footer.address", "Footer: address"],
  ["contact.address", "Contact page: address"],
  ["contact.phone", "Contact page: telephone numbers"],
  ["contact.email", "Contact page: email address"],
];

export function websiteTextEntries(extra = {}) {
  const fromTranslations = Object.keys(translations.en)
    .filter((key) => !managedElsewhere.some((pattern) => pattern.test(key)))
    .map((key) => ({ key, en: translations.en[key], mr: translations.mr[key] ?? "" }));
  const fromComponents = localText.map(([key]) => ({ key, ...(extra[key] ?? { en: "", mr: "" }) }));
  return [...homeEntries.map((e) => ({ ...e, group: "Home page" })), ...fromComponents.map((e) => ({ ...e, group: "Contact details and footer" })), ...fromTranslations.map((e) => ({ ...e, group: groupOf(e.key) }))];
}
