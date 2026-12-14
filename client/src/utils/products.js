import { pickText } from "../context/PublicContent";

/** Adds menu or list entries for managed products that have no hand-built page. */
export function withNewProducts(builtIn, products, base) {
  if (!products) return builtIn;
  const known = new Set(builtIn.map((entry) => entry.path));
  const added = products
    .filter((p) => !known.has(`${base}/${p.key}`))
    .map((p) => ({ key: p.key, path: `${base}/${p.key}`, label: { en: p.name.en, mr: pickText(p.name, "mr") } }));
  const rates = builtIn.findIndex((entry) => entry.key === "interestRates");
  // Keep the interest rates link last, and drop entries whose product has been archived.
  const present = new Set(products.map((p) => `${base}/${p.key}`));
  const kept = builtIn
    .filter((entry) => entry.key === "interestRates" || !products.length || present.has(entry.path))
    .map((entry) => {
      // A renamed product is shown under its new name.
      const product = products.find((p) => `${base}/${p.key}` === entry.path);
      return product ? { ...entry, label: { en: product.name.en, mr: pickText(product.name, "mr") } } : entry;
    });
  const at = rates < 0 ? kept.length : kept.findIndex((entry) => entry.key === "interestRates");
  return [...kept.slice(0, at), ...added, ...kept.slice(at)];
}

/**
 * Cards on the Loans and Deposits overview pages: designed cards keep their icon,
 * managed wording replaces theirs, archived products disappear and new ones are added.
 */
export function productCards(builtIn, products, base, language, newIcon) {
  if (!products?.length) return builtIn;
  return products.map((product) => {
    const path = `${base}/${product.key}`;
    const card = builtIn.find((entry) => entry.path === path);
    return {
      id: product.key,
      path,
      Icon: card?.Icon ?? newIcon,
      title: pickText(product.name, language),
      description: pickText(product.summary, language),
    };
  });
}
