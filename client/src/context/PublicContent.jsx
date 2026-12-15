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
const POLL_EVERY_MS = 15_000; // how often an open page checks for changes made in the admin panel
const MIN_GAP_MS = 3_000; // avoids repeated requests when several triggers fire together

export function PublicContentProvider({ children }) {
  const [content, setContent] = useState(undefined); // undefined while loading, null if unavailable
  const fetchedAt = useRef(0);
  const snapshot = useRef("");
  const { pathname } = useLocation();

  const refresh = useCallback(() => {
    if (Date.now() - fetchedAt.current < MIN_GAP_MS) return;
    fetchedAt.current = Date.now();
    api("/public/content")
      .then((response) => {
        // Only re-render when something actually changed.
        const next = JSON.stringify(response.data ?? null);
        if (next === snapshot.current) return;
        snapshot.current = next;
        setContent(response.data);
      })
      .catch(() => {
        fetchedAt.current = 0;
        setContent((current) => current ?? null);
      });
  }, []);

  // On every page change.
  useEffect(refresh, [pathname, refresh]);

  // While the page is open: regularly, and immediately when the visitor returns to the tab.
  useEffect(() => {
    const visible = () => document.visibilityState === "visible";
    const timer = window.setInterval(() => visible() && refresh(), POLL_EVERY_MS);
    const onShow = () => visible() && refresh();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [refresh]);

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
