import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { translations } from "../locales/translations";
import { pickText, useManaged } from "./PublicContent";

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const savedLanguage = localStorage.getItem("thane-bank-language");
    return savedLanguage === "mr" ? "mr" : "en";
  });

  // Wording staff have changed and published takes the place of the built-in wording.
  const managed = useManaged("website_text");
  const overrides = useMemo(() => new Map((managed ?? []).map((entry) => [entry.key, entry.text])), [managed]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const changeLanguage = (newLanguage) => {
    if (!["en", "mr"].includes(newLanguage)) return;

    localStorage.setItem("thane-bank-language", newLanguage);
    setLanguage(newLanguage);
  };

  const value = useMemo(
    () => ({
      language,
      changeLanguage,
      t: (key) => pickText(overrides.get(key), language) || (translations[language][key] ?? key),
      // For wording kept beside a component rather than in the translation file.
      text: (key, fallback) => pickText(overrides.get(key), language) || fallback,
    }),
    [language, overrides],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
