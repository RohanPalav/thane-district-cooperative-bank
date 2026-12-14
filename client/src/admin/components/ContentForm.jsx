import { useId, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, Upload, FileText } from "lucide-react";
import { api } from "../../services/apiClient";
import ContentPreview from "./ContentPreview";
import { Alert, Input, useAction } from "./ui";

const blankPair = () => ({ en: "", mr: "" });

export function emptyData(type) {
  return Object.fromEntries(
    type.fields.map((f) => {
      if (f.kind === "sections") return [f.key, []];
      if (f.bilingual) return [f.key, blankPair()];
      if (f.kind === "select") return [f.key, f.options[0].value];
      return [f.key, ""];
    }),
  );
}

/** Fills the form from a stored version, keeping only fields the category currently has. */
export function toFormData(type, data) {
  const base = emptyData(type);
  for (const f of type.fields) {
    const value = data?.[f.key];
    if (value !== undefined && value !== null) base[f.key] = value;
  }
  return base;
}

function FileField({ field, kind, value, onChange, error }) {
  const id = useId();
  const action = useAction();
  const [name, setName] = useState("");

  const upload = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const result = await action.run(() => api("/files", { method: "POST", form }));
    if (result.ok) {
      setName(result.value.data.originalName);
      onChange(result.value.data.id);
    }
  };

  return (
    <div>
      <span className="adm-label">{field.label}{field.required && " *"}</span>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#b9c8d6] bg-[#fafcfd] p-3">
        {value && kind === "image" && <img src={`/api/v1/files/${value}`} alt="Current picture" className="h-20 max-w-[180px] rounded-lg object-contain" />}
        {value && kind === "pdf" && (
          <a href={`/api/v1/files/${value}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-[#173e70] underline">
            <FileText size={18} /> {name || "Open current PDF"}
          </a>
        )}
        <label htmlFor={id} className="adm-btn adm-btn-secondary cursor-pointer">
          <Upload size={15} /> {action.busy ? "Uploading…" : value ? "Replace" : kind === "image" ? "Choose picture" : "Choose PDF"}
        </label>
        <input id={id} type="file" className="sr-only" accept={kind === "image" ? "image/jpeg,image/png,image/webp" : "application/pdf"} onChange={upload} disabled={action.busy} />
        {value && !field.required && <button type="button" className="adm-btn adm-btn-danger adm-btn-small" onClick={() => { onChange(""); setName(""); }}><Trash2 size={13} /> Remove</button>}
      </div>
      <p className="adm-help">{field.help ?? (kind === "image" ? "JPG, PNG or WebP." : "PDF only.")}</p>
      {(error || action.error) && <p className="adm-error" role="alert">{error || action.error.message}</p>}
    </div>
  );
}

function Pair({ field, value, onChange, errors, path }) {
  const as = field.kind === "textarea" ? "textarea" : "input";
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Input label={`${field.label} (English)${field.required ? " *" : ""}`} as={as} value={value.en} onChange={(e) => onChange({ ...value, en: e.target.value })} error={errors[`${path}.en`]} help={field.help} />
      <Input label={`${field.label} (मराठी)`} as={as} lang="mr" value={value.mr} onChange={(e) => onChange({ ...value, mr: e.target.value })} error={errors[`${path}.mr`]} help="Leave empty to show the English text." />
    </div>
  );
}

function Sections({ field, value, onChange, errors }) {
  const update = (i, patch) => onChange(value.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const move = (i, to) => {
    const next = [...value];
    [next[i], next[to]] = [next[to], next[i]];
    onChange(next);
  };
  return (
    <fieldset>
      <legend className="adm-label">{field.label}</legend>
      <p className="adm-help mb-3">{field.help}</p>
      <div className="space-y-3">
        {value.map((section, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-[#e3e9ee] bg-[#fafcfd] p-4">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[#173e70]">Section {i + 1}</strong>
              <span className="flex gap-1">
                <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="Move section up"><ArrowUp size={13} /></button>
                <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" disabled={i === value.length - 1} onClick={() => move(i, i + 1)} aria-label="Move section down"><ArrowDown size={13} /></button>
                <button type="button" className="adm-btn adm-btn-danger adm-btn-small" onClick={() => onChange(value.filter((_, n) => n !== i))} aria-label="Delete section"><Trash2 size={13} /></button>
              </span>
            </div>
            <Pair field={{ label: "Heading", kind: "text", required: true }} value={section.label} onChange={(label) => update(i, { label })} errors={errors} path={`${field.key}.${i}.Heading`} />
            <Pair field={{ label: "Points", kind: "textarea", required: true, help: "One point per line." }} value={section.text} onChange={(text) => update(i, { text })} errors={errors} path={`${field.key}.${i}.Points`} />
          </div>
        ))}
      </div>
      <button type="button" className="adm-btn adm-btn-secondary mt-3" onClick={() => onChange([...value, { label: blankPair(), text: blankPair() }])}><Plus size={15} /> Add section</button>
      {errors[field.key] && <p className="adm-error">{errors[field.key]}</p>}
    </fieldset>
  );
}

/**
 * Guided form for any category. `onSave(data, submit)` performs the request and throws on failure.
 */
export default function ContentForm({ type, initial, slotKey, onSave, onCancel }) {
  const [data, setData] = useState(() => toFormData(type, initial));
  const action = useAction();
  const errors = action.fields;
  const set = (key, value) => setData((d) => ({ ...d, [key]: value }));
  const save = (submit) => action.run(() => onSave(data, submit));

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1.4fr_1fr]">
      <form className="adm-card space-y-5 p-5" noValidate onSubmit={(e) => { e.preventDefault(); save(true); }}>
        {type.fields.map((field) => {
          const value = data[field.key];
          if (field.kind === "sections") return <Sections key={field.key} field={field} value={value} onChange={(v) => set(field.key, v)} errors={errors} />;
          if (field.bilingual) return <Pair key={field.key} field={field} value={value} onChange={(v) => set(field.key, v)} errors={errors} path={field.key} />;
          if (field.kind === "image" || field.kind === "pdf") {
            const kind = type.type === "site_file" ? (slotKey?.startsWith("/images/") ? "image" : "pdf") : field.kind;
            return <FileField key={field.key} field={field} kind={kind} value={value} onChange={(v) => set(field.key, v)} error={errors[field.key]} />;
          }
          const common = { label: `${field.label}${field.required ? " *" : ""}`, help: field.help, error: errors[field.key], value: value ?? "", onChange: (e) => set(field.key, e.target.value) };
          if (field.kind === "select") {
            return <Input key={field.key} {...common} as="select">{field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Input>;
          }
          if (field.kind === "textarea") return <Input key={field.key} {...common} as="textarea" />;
          return <Input key={field.key} {...common} type={field.kind === "date" ? "date" : "text"} inputMode={field.kind === "number" ? "decimal" : undefined} />;
        })}
        <Alert error={action.error} />
        <div className="flex flex-wrap justify-end gap-2 border-t border-[#edf1f4] pt-4">
          {onCancel && <button type="button" className="adm-btn adm-btn-secondary" onClick={onCancel}>Cancel</button>}
          <button type="button" className="adm-btn adm-btn-secondary" disabled={action.busy} onClick={() => save(false)}>Save as draft</button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={action.busy}>Send for approval</button>
        </div>
        <p className="adm-help text-right">Nothing changes on the website until another authorised administrator approves and publishes it.</p>
      </form>
      <div className="xl:sticky xl:top-20">
        <ContentPreview type={type} data={data} />
      </div>
    </div>
  );
}
