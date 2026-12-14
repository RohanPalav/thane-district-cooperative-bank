import { useState } from "react";
import { api } from "./apiClient";
import { useLanguage } from "../context/LanguageContext";

const messages = {
  en: { failed: "Your request could not be sent. Please check your details and try again.", busy: "Too many requests. Please try again after some time." },
  mr: { failed: "आपली विनंती पाठवता आली नाही. कृपया माहिती तपासून पुन्हा प्रयत्न करा.", busy: "खूप विनंत्या पाठवल्या आहेत. कृपया काही वेळाने पुन्हा प्रयत्न करा." },
};

/** Sends a website form to the bank. `submit` resolves to the reference number, or null on failure. */
export function useEnquiry() {
  const { language } = useLanguage();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (type, form, extra = {}) => {
    // Accepts a form element, or FormData already prepared by the caller.
    const fields = Object.fromEntries(form instanceof FormData ? form : new FormData(form));
    setSending(true);
    setError("");
    try {
      const { data } = await api("/public/enquiries", { method: "POST", body: { type, language, ...fields, ...extra } });
      return data.reference;
    } catch (caught) {
      const text = messages[language] ?? messages.en;
      const detail = Object.values(caught.fields ?? {})[0];
      setError(caught.code === "RATE_LIMITED" ? text.busy : [text.failed, language === "en" ? detail : ""].filter(Boolean).join(" "));
      return null;
    } finally {
      setSending(false);
    }
  };

  return { sending, error, submit, clearError: () => setError("") };
}
