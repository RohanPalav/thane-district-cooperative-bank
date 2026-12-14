import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { FileText, Landmark } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { pickText, useManaged } from "../../context/PublicContent";

function NoticeCard({ notice, content, isMarathi }) {
  return (
        <section
          id={notice.id}
          aria-label={notice.label}
          className="scroll-mt-48 overflow-hidden rounded-2xl border border-[#E7ECE9] bg-white shadow-[0_8px_28px_rgba(23,62,112,0.06)]"
        >
          {/* Greeting */}
          <div className="flex items-center gap-4 border-b border-[#E7ECE9] bg-[#F5FAF6] px-5 py-6 sm:px-9 sm:py-7">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E5F3EA] text-[#25845d]">
              <Landmark size={24} strokeWidth={1.8} />
            </div>

            <p className="text-lg font-semibold text-[#173E70] sm:text-xl">
              {notice.greeting}
            </p>
          </div>

          {/* Notice content */}
          <div className="space-y-7 px-5 py-8 sm:px-9 sm:py-10 lg:px-12">
            {notice.paragraphs.map((paragraph, index) => (
              <p
                key={index}
                className="text-base font-medium leading-8 text-[#40566C] sm:text-lg sm:leading-9"
              >
                {paragraph}
              </p>
            ))}
            {notice.image && <img src={notice.image} alt="" className="mx-auto max-h-[520px] rounded-xl" />}
            {notice.attachment && (
              <a href={notice.attachment} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-[#173E70] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#25845d]">
                <FileText size={17} />
                {isMarathi ? "पीडीएफ उघडा" : "Open PDF"}
              </a>
            )}
          </div>

          {/* Signature */}
          {notice.designation && (
          <div className="border-t border-[#E7ECE9] bg-[#F5FAF6] px-5 py-7 sm:px-9 sm:py-9">
            <div className="ml-auto flex max-w-md flex-col items-center rounded-xl border border-[#DCEBE1] bg-white px-5 py-7 text-center shadow-sm">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#E5F3EA] text-[#25845d]">
                <FileText size={21} />
              </div>

              <p className="text-lg font-bold text-[#173E70] sm:text-xl">
                {notice.designation}
              </p>

              <div className="my-4 h-1 w-12 rounded-full bg-[#25845d]" />

              <p className="text-sm font-semibold leading-7 text-[#40566C] sm:text-base">
                {content.bankName}
              </p>
            </div>
          </div>
          )}
        </section>
  );
}

function ImportantNotice() {
  const { language } = useLanguage();
  const isMarathi = language === "mr";

  const content = isMarathi
    ? {
        eyebrow: "बँकिंग आणि ग्राहक सेवा",
        title: "महत्त्वाची सूचना",
        greeting: "प्रिय ग्राहकांनो,",
        paragraphs: [
          "भारतीय रिझर्व्ह बँकेकडून प्राप्त झालेल्या मार्गदर्शक सूचनांनुसार, १ जानेवारी २०१२ पासून बँकेने विविध व्यवहारांसाठी केवळ CTS 2010 सक्षम धनादेशांचा वापर करणे आवश्यक आहे.",
          "त्यामुळे आपणास विनंती करण्यात येते की, आपल्या संबंधित शाखेतून जुनी धनादेश पुस्तिका बदलून CTS 2010 सक्षम धनादेश पुस्तिका घ्यावी. आपण ३१ डिसेंबर २०१२ नंतरच्या तारखेचा कोणताही पुढील दिनांकाचा धनादेश दिला असल्यास, तो संबंधित व्यक्तीकडून परत घेऊन त्याऐवजी नवीन CTS 2010 सक्षम धनादेश द्यावा.",
        ],
        designation: "मुख्य कार्यकारी अधिकारी",
        bankName: "ठाणे जिल्हा मध्यवर्ती सहकारी बँक लिमिटेड",
      }
    : {
        eyebrow: "BANKING & CUSTOMER SERVICES",
        title: "Important Notice",
        greeting: "Dear Customer,",
        paragraphs: [
          "You are hereby informed that as per guidelines received from Reserve Bank of India, from 1st of January 2012 Bank have to use only CTS 2010 enabled cheques for various transactions.",
          "You are therefore requested to exchange your cheque book from your respective branche & obtain the CTS 2010 enabled cheque book. If you have issued any post dated cheque which date is greater than 31st Dec. 2012. You are requested to collect the same from your party & issue him new CTS 2010 enable cheque.",
        ],
        designation: "Chief Executive Officer",
        bankName: "The Thane District Central Co-Op Bank Ltd",
      };

  const managedNotices = useManaged("notice");
  const ticker = useManaged("ticker");
  const { hash } = useLocation();

  const paragraphsOf = (value) => value.split(/\n{2,}/).filter(Boolean);
  const cards = [
    // Announcements that carry more detail are opened from the news ticker.
    ...(ticker ?? [])
      .filter((item) => pickText(item.details, language) || item.image)
      .map((item) => ({ id: `news-${item.id}`, label: pickText(item.message, language), greeting: pickText(item.message, language), paragraphs: paragraphsOf(pickText(item.details, language)), image: item.image })),
    ...(managedNotices
      ? managedNotices.map((item) => ({
          id: `notice-${item.id}`,
          label: pickText(item.title, language),
          greeting: pickText(item.greeting, language) || pickText(item.title, language),
          paragraphs: paragraphsOf(pickText(item.body, language)),
          designation: pickText(item.signatory, language),
          attachment: item.attachment,
        }))
      : [{ id: "notice", label: content.title, greeting: content.greeting, paragraphs: content.paragraphs, designation: content.designation }]),
  ];

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash, cards.length]);

  return (
    <main
      className={`relative isolate min-h-screen overflow-hidden bg-gradient-to-br from-[#F1F8F4] via-[#F8FBF8] to-[#EDF4FA] ${
        isMarathi
          ? '[font-family:"Nirmala_UI","Noto_Sans_Devanagari",sans-serif]'
          : "font-['Poppins']"
      }`}
    >
      {/* Decorative background elements */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-32 -z-10 h-80 w-80 rounded-full bg-[#25845d]/[0.055] blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 bottom-10 -z-10 h-96 w-96 rounded-full bg-[#173E70]/[0.055] blur-3xl"
      />

      <div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8 sm:py-16 lg:py-20">
        {/* Page heading */}
        <div className="mb-10">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-[#25845d]">
            {content.eyebrow}
          </p>

          <h1 className="text-4xl font-bold leading-tight text-[#173E70] sm:text-5xl lg:text-6xl">
            {content.title}
          </h1>
        </div>

        {cards.length === 0 && managedNotices !== null && (
          <p className="text-base font-medium text-[#52677C]">{isMarathi ? "सध्या कोणतीही सूचना नाही." : "There are no notices at present."}</p>
        )}

        <div className="space-y-8">
          {cards.map((notice) => (
            <NoticeCard key={notice.id} notice={notice} content={content} isMarathi={isMarathi} />
          ))}
        </div>
      </div>
    </main>
  );
}

export default ImportantNotice;
