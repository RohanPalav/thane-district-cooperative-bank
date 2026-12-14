import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, CheckCircle2, X } from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import { welcomeContent } from "../../data/homeContent";
import { useEnquiry } from "../../services/enquiries";
import { OPEN_CONTACT_FORM } from "../../utils/contactForm";
import Honeypot from "./Honeypot";
import "../sections/WelcomeSection.css";

/** The "Get in Touch" form. It is mounted once for the whole site and opened by an event. */
export default function ContactPopup() {
  const { language, text } = useLanguage();
  const builtIn = welcomeContent[language] || welcomeContent.en;
  const content = {
    ...builtIn,
    ...Object.fromEntries(
      ["formTitle", "formDescription", "successTitle", "successDescription"].map((name) => [name, text(`home.welcome.${name}`, builtIn[name])]),
    ),
  };
  const enquiry = useEnquiry();
  const nameInputRef = useRef(null);
  const [reference, setReference] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // The chatbot stays open while this form is displayed.
  useEffect(() => {
    const open = () => {
      setShowSuccess(false);
      setIsFormOpen(true);
    };
    window.addEventListener(OPEN_CONTACT_FORM, open);
    return () => window.removeEventListener(OPEN_CONTACT_FORM, open);
  }, []);

  // Manage modal keyboard behaviour and background scrolling.
  useEffect(() => {
    if (!isFormOpen) return;

    const previousOverflow = document.body.style.overflow;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsFormOpen(false);
      }
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleEscape);

    nameInputRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isFormOpen]);

  // Automatically dismiss the confirmation message.
  useEffect(() => {
    if (!showSuccess) return;

    const timeout = window.setTimeout(() => {
      setShowSuccess(false);
    }, 6000);

    return () => window.clearTimeout(timeout);
  }, [showSuccess]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    const received = await enquiry.submit("CALLBACK", event.currentTarget);
    if (!received) return;
    setReference(received);
    setIsFormOpen(false);
    setShowSuccess(true);
  };

  const contactModal = isFormOpen
    ? createPortal(
        <div
          className="contact-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsFormOpen(false);
            }
          }}
        >
          <div
            className="contact-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contact-modal-title"
          >
            <button
              type="button"
              className="contact-modal-close"
              onClick={() => setIsFormOpen(false)}
              aria-label={content.close}
            >
              <X size={21} />
            </button>

            <div className="contact-modal-icon" aria-hidden="true">
              ✦
            </div>

            <h2 id="contact-modal-title">{content.formTitle}</h2>

            <p className="contact-modal-description">
              {content.formDescription}
            </p>

            <form onSubmit={handleSubmit} className="contact-form">
              <div className="contact-form-field">
                <label htmlFor="contact-name">{content.nameLabel}</label>

                <input
                  ref={nameInputRef}
                  id="contact-name"
                  name="name"
                  type="text"
                  placeholder={content.namePlaceholder}
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </div>

              <div className="contact-form-field">
                <label htmlFor="contact-mobile">{content.mobileLabel}</label>

                <input
                  id="contact-mobile"
                  name="mobile"
                  type="tel"
                  placeholder={content.mobilePlaceholder}
                  autoComplete="tel"
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  title="Enter a valid 10-digit Indian mobile number."
                  required
                />
              </div>

              <div className="contact-form-field">
                <label htmlFor="contact-message">{content.messageLabel}</label>

                <textarea
                  id="contact-message"
                  name="message"
                  rows={3}
                  placeholder={content.messagePlaceholder}
                  maxLength={1000}
                />
              </div>

              <Honeypot />

              {enquiry.error && (
                <p role="alert" style={{ color: "#b42318", fontSize: 13, margin: 0 }}>
                  {enquiry.error}
                </p>
              )}

              <button type="submit" className="contact-submit-button" disabled={enquiry.sending}>
                {content.submit}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>,
        document.body,
      )
    : null;

  const successToast = showSuccess
    ? createPortal(
        <div className="contact-success-toast" role="status" aria-live="polite">
          <CheckCircle2 size={25} aria-hidden="true" />

          <div>
            <p className="contact-success-title">{content.successTitle}</p>

            <p className="contact-success-description">
              {content.successDescription}{reference && ` (${reference})`}
            </p>
          </div>

          <button
            type="button"
            className="contact-success-close"
            onClick={() => setShowSuccess(false)}
            aria-label={content.close}
          >
            <X size={18} />
          </button>
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      {contactModal}
      {successToast}
    </>
  );
}
