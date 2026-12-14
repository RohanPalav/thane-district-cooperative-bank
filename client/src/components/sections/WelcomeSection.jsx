import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import { welcomeContent } from "../../data/homeContent";
import { openContactForm } from "../../utils/contactForm";
import "./WelcomeSection.css";
import bankBuilding from "../../assets/homepage/bank-building.jpg";


function WelcomeSection() {
  const { language, text } = useLanguage();
  const builtIn = welcomeContent[language] || welcomeContent.en;
  // Staff can change any of this wording; the built-in text shows until they do.
  const content = {
    ...builtIn,
    ...Object.fromEntries(
      ["eyebrow", "heading", "introduction", "objectivesHeading", "objectivesDescription"].map((name) => [name, text(`home.welcome.${name}`, builtIn[name])]),
    ),
    objectives: builtIn.objectives.map((objective, i) => ({
      ...objective,
      title: text(`home.objectives.${i}.title`, objective.title),
      description: text(`home.objectives.${i}.description`, objective.description),
    })),
  };
  const sectionRef = useRef(null);
  const objectivesRef = useRef(null);

  const [isVisible, setIsVisible] = useState(false);
  const [areObjectivesVisible, setAreObjectivesVisible] = useState(false);

  // Reveal the welcome section and animate the background image.
  useEffect(() => {
    const section = sectionRef.current;

    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(section);
        }
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -40px 0px",
      },
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  // Reveal the objective cards when the card grid enters the viewport.
  useEffect(() => {
    const objectives = objectivesRef.current;

    if (!objectives) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setAreObjectivesVisible(true);
          observer.unobserve(objectives);
        }
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -50px 0px",
      },
    );

    observer.observe(objectives);

    return () => observer.disconnect();
  }, []);

  // Automatically open the contact form 2.5 seconds after
  // the splash screen has completely finished disappearing.
  useEffect(() => {
    let popupTimer;

    const handleSplashComplete = () => {
      popupTimer = window.setTimeout(() => {
        openContactForm();
      }, 200);
    };

    window.addEventListener("tdcc-splash-complete", handleSplashComplete, {
      once: true,
    });

    return () => {
      window.removeEventListener("tdcc-splash-complete", handleSplashComplete);

      if (popupTimer) {
        window.clearTimeout(popupTimer);
      }
    };
  }, []);

  return (
    <>
      <section
        ref={sectionRef}
        aria-labelledby="welcome-heading"
        className={`welcome-section ${
          isVisible ? "welcome-section-visible" : ""
        }`}
      >
        <div className="welcome-sticky-background" aria-hidden="true">
          <img src={bankBuilding} alt="" className="welcome-background-image" />
          <div className="welcome-background-overlay" />
        </div>

        <div className="welcome-content-wrapper">
          <div className="welcome-content">
            <p className="welcome-eyebrow">{content.eyebrow}</p>

            <h1 id="welcome-heading" className="welcome-heading">
              {content.heading}
              <span className="welcome-heading-accent">.</span>
            </h1>

            <div className="welcome-introduction">{content.introduction}</div>

            <div className="welcome-objectives-heading">
              <div className="welcome-objectives-heading-copy">
                <p className="welcome-objectives-eyebrow">
                  {language === "mr"
                    ? "आमची बांधिलकी"
                    : "OUR PURPOSE & COMMITMENT"}
                </p>

                <h2>{content.objectivesHeading}</h2>

                <p className="welcome-objectives-description">
                  {content.objectivesDescription}
                </p>
              </div>

              <div className="welcome-objectives-count" aria-hidden="true">
                <span>08</span>
                <small>{language === "mr" ? "उद्दिष्टे" : "OBJECTIVES"}</small>
              </div>
            </div>

            <div
              ref={objectivesRef}
              className={`welcome-objectives-grid ${
                areObjectivesVisible ? "welcome-objectives-visible" : ""
              }`}
            >
              {content.objectives.map((objective, index) => {
                const ObjectiveIcon = objective.icon;

                return (
                  <article
                    key={index}
                    className="welcome-objective-card"
                    style={{ "--card-index": index }}
                  >
                    <div className="welcome-objective-card-top">
                      <div
                        className={`welcome-objective-icon welcome-objective-icon-${(index % 4) + 1}`}
                        aria-hidden="true"
                      >
                        <ObjectiveIcon size={23} strokeWidth={1.8} />
                      </div>

                      <span className="welcome-objective-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <h3>{objective.title}</h3>

                    <p>{objective.description}</p>

                    <div className="welcome-objective-card-accent" />
                  </article>
                );
              })}
            </div>

            <button
              type="button"
              className="welcome-contact-button"
              onClick={openContactForm}
            >
              {content.getInTouch}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

    </>
  );
}

export default WelcomeSection;
