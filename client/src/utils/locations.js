import { pickText } from "../context/PublicContent";

/** Numbers managed branches or ATMs for the directory, and gives each one a map link. */
export const toLocations = (entries) =>
  entries.map((entry, index) => ({
    ...entry,
    id: index + 1,
    latitude: entry.latitude ?? undefined,
    longitude: entry.longitude ?? undefined,
    googleMapsUrl: entry.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Thane District Central Co-operative Bank ${pickText(entry.name, "en")} ${pickText(entry.address, "en")}`)}`,
  }));

/** Picks the name and address in the visitor's language. A Marathi entry left empty shows the English one. */
export const inLanguage = (entries, language) =>
  entries.map((entry) => ({ ...entry, name: pickText(entry.name, language), address: pickText(entry.address, language) }));
