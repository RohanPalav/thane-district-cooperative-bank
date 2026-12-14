import { useState } from "react";
import { FileText } from "lucide-react";
import { RichText } from "../../utils/richText";

/** An approximation of how the change will look to a visitor, in either language. */
export default function ContentPreview({ type, data, title = "Preview" }) {
  const [lang, setLang] = useState("en");
  const [device, setDevice] = useState("desktop");
  const pick = (value) => (value && typeof value === "object" ? value[lang] || value.en : value) || "";
  const fileUrl = (id) => (id ? `/api/v1/files/${id}` : null);
  const image = fileUrl(data.image ?? data.photo ?? (type.type === "site_file" ? data.file : null));
  const pdf = fileUrl(data.attachment ?? data.document ?? (type.type === "site_file" ? null : data.file));
  const has = (key) => type.fields.some((f) => f.key === key);

  let body;
  if (type.type === "banner") {
    const src = fileUrl(device === "desktop" ? data.image : data.mobileImage);
    body = (
      <>
        <div className="mb-2 flex gap-1">
          {["desktop", "phone"].map((d) => <button key={d} type="button" className={`adm-btn adm-btn-small ${device === d ? "adm-btn-primary" : "adm-btn-secondary"}`} onClick={() => setDevice(d)}>{d === "desktop" ? "Computer" : "Phone"}</button>)}
        </div>
        {src ? <img src={src} alt={data.alt} className={`rounded-xl ${device === "desktop" ? "w-full" : "mx-auto max-w-[220px]"}`} /> : <p className="adm-help">Choose a picture to see it here.</p>}
      </>
    );
  } else if (type.type === "ticker") {
    body = (
      <>
        <p className={`truncate rounded-lg px-4 py-2.5 font-semibold ${data.kind === "security" ? "bg-[#fdecea] text-[#a32018]" : "bg-[#e5f3ea] text-[#173e70]"}`}>{pick(data.message) || "Headline"}</p>
        {image && <img src={image} alt="" className="mt-3 rounded-xl" />}
        <p className="mt-3 whitespace-pre-line">{pick(data.details)}</p>
      </>
    );
  } else if (type.type === "chatbot") {
    body = (
      <div className="space-y-2">
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#173e70] px-4 py-2 text-white">{pick(data.question) || "Question"}</p>
        <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-sm bg-[#eef5f1] px-4 py-3">
          <RichText text={pick(data.answer)} linkClass="font-semibold text-[#25845d] underline" />
          {pick(data.linkLabel) && <p className="mt-3 font-semibold text-[#25845d]">{pick(data.linkLabel)} ›</p>}
        </div>
      </div>
    );
  } else {
    const heading = pick(data[type.titleField]);
    const rows = type.fields.filter((f) => !["image", "pdf", "sections"].includes(f.kind) && f.key !== type.titleField && !["displayOrder", "kind"].includes(f.key));
    body = (
      <article>
        {image && <img src={image} alt="" className="mb-3 max-h-64 w-full rounded-xl object-contain" />}
        <h3 className="text-lg font-bold text-[#173e70]">{heading || "Title"}</h3>
        <div className="mb-3 mt-1 h-1 w-12 rounded bg-[#25845d]" />
        {rows.map((f) => {
          const value = pick(data[f.key]);
          if (value === "" || value === null) return null;
          return <p key={f.key} className="mb-2 whitespace-pre-line break-words"><span className="font-semibold text-[#5f6b73]">{f.label}: </span>{String(value)}</p>;
        })}
        {has("sections") && data.sections?.map((s, i) => (
          <section key={i} className="mt-3">
            <h4 className="font-bold text-[#173e70]">{pick(s.label)}</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5">{pick(s.text).split("\n").filter(Boolean).map((line, n) => <li key={n}>{line}</li>)}</ul>
          </section>
        ))}
        {pdf && <a href={pdf} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 font-semibold text-[#25845d]"><FileText size={17} /> Open PDF</a>}
      </article>
    );
  }

  return (
    <section className="adm-card overflow-hidden" aria-label={title}>
      <div className="flex items-center justify-between border-b border-[#edf1f4] px-4 py-2.5">
        <h2 className="text-[14px] font-bold">{title}</h2>
        <span className="flex gap-1">
          {[["en", "English"], ["mr", "मराठी"]].map(([code, label]) => (
            <button key={code} type="button" aria-pressed={lang === code} className={`adm-btn adm-btn-small ${lang === code ? "adm-btn-primary" : "adm-btn-secondary"}`} onClick={() => setLang(code)}>{label}</button>
          ))}
        </span>
      </div>
      <div className="p-5" lang={lang}>{body}</div>
    </section>
  );
}
