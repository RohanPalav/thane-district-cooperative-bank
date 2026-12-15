import { demoAtms, demoBranches } from "./locatorDemoData";
import { leadershipContent } from "./homeContent";

/**
 * Marathi for names and addresses that were stored in English only, for example before the Marathi
 * columns existed. Entries typed in by staff in both languages never use this.
 */
export const knownMarathi = new Map([
  ...[...demoAtms, ...demoBranches].flatMap((place) => [
    [place.name.en, place.name.mr],
    [place.address.en, place.address.mr],
  ]),
  ...leadershipContent.en.officials.map((official, i) => [official.name, leadershipContent.mr.officials[i].name]),
]);
