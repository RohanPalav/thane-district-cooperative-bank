import { useLanguage } from "../../context/LanguageContext";
import { leadershipContent } from "../../data/homeContent";
import { pickText, useManaged } from "../../context/PublicContent";
import "./LeadershipSection.css";



function LeadershipSection() {
  const { language, text } = useLanguage();
  const leaders = useManaged("leader");

  const builtIn = leadershipContent[language] || leadershipContent.en;
  const content = {
    eyebrow: text("home.leadership.eyebrow", builtIn.eyebrow),
    heading: text("home.leadership.heading", builtIn.heading),
    description: text("home.leadership.description", builtIn.description),
    officials: leaders
      ? leaders.map((leader) => ({ name: pickText(leader.name, language), designation: pickText(leader.designation, language), image: leader.photo }))
      : builtIn.officials,
  };

  return (
    <section
      className="leadership-section"
      aria-labelledby="leadership-heading"
    >
      <div className="leadership-background-decoration" aria-hidden="true">
        <span className="leadership-decoration-circle leadership-circle-one" />
        <span className="leadership-decoration-circle leadership-circle-two" />
      </div>

      <div className="leadership-container">
        <div className="leadership-intro">
          <p className="leadership-eyebrow">{content.eyebrow}</p>

          <h2 id="leadership-heading" className="leadership-heading">
            {content.heading}
            <span className="leadership-heading-accent">.</span>
          </h2>

          <p className="leadership-description">{content.description}</p>
        </div>

        <div className="leadership-grid">
          {content.officials.map((official, index) => (
            <article
              className={`leadership-card leadership-card-${index + 1}`}
              key={official.name}
            >
              <div className="leadership-portrait-area">
                <div className="leadership-portrait">
                  <img
                    src={official.image}
                    alt={official.name}
                    loading="lazy"
                  />
                </div>
              </div>

              <div className="leadership-profile-details">
                <h3 className="leadership-name">{official.name}</h3>
                <p className="leadership-designation">{official.designation}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="leadership-bottom-line" aria-hidden="true">
          <span className="leadership-bottom-line-accent" />
          <span className="leadership-bottom-line-rest" />
        </div>
      </div>
    </section>
  );
}

export default LeadershipSection;
