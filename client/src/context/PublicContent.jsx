import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { knownMarathi } from "../data/knownMarathi";
import { api } from "../services/apiClient";

/**
 * Published website content from the server.
 *
 * useManaged(type) returns
 *   null  - the category is not managed, or the server is unreachable: show the built-in content
 *   []    - still loading, or nothing is currently published
 *   [...] - the published entries
 */
const PublicContentContext = createContext(undefined);
const REFRESH_AFTER_MS = 60_000;

export function PublicContentProvider({ children }) {
  const [content, setContent] = useState(undefined); // undefined while loading, null if unavailable
  const fetchedAt = useRef(0);
  const { pathname } = useLocation();

  useEffect(() => {
    if (Date.now() - fetchedAt.current < REFRESH_AFTER_MS) return;
    fetchedAt.current = Date.now();
    api("/public/content")
      .then((response) => setContent(response.data))
      .catch(() => {
        fetchedAt.current = 0;
        setContent((current) => current ?? null);
      });
  }, [pathname]);

  return <PublicContentContext.Provider value={content}>{children}</PublicContentContext.Provider>;
}

const loading = [];

export function useManaged(type) {
  const content = useContext(PublicContentContext);
  if (content === undefined) return loading;
  return content?.[type] ?? null;
}

/** The text in the visitor's language, falling back to English. */
export const pickText = (value, language) =>
  typeof value === "string" ? (language === "mr" && knownMarathi.get(value)) || value : value?.[language] || value?.en || "";

/** Returns the current address for a file or picture the website links to by a fixed path. */
export function useSiteFile() {
  const files = useManaged("site_file");
  return useCallback((path) => files?.find((f) => f.key === path)?.file ?? path, [files]);
}
