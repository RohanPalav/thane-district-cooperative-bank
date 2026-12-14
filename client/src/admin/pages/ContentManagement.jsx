import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FilePlus2, PencilLine, Archive, History } from "lucide-react";
import { api, query } from "../../services/apiClient";
import { websiteTextEntries } from "../../data/websiteText";
import { footerText } from "../../data/contactDetails";
import ContentForm from "../components/ContentForm";
import { Badge, Input, PageHeader, Pagination, State, StatusBadge, formatDateTime, useLoad } from "../components/ui";

const actions = [
  { value: "add", label: "Add something new", icon: FilePlus2, help: "Create a new entry." },
  { value: "modify", label: "Change something", icon: PencilLine, help: "Edit what is already there." },
  { value: "remove", label: "Delete or archive", icon: Archive, help: "Take it off the website. Its history is always kept." },
  { value: "restore", label: "Bring something back", icon: History, help: "Restore an archived entry." },
];
const step = "mb-4 text-[13px] font-bold uppercase tracking-wide text-[#25845d]";

function ItemList({ type, action, onOpen }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const state = action === "restore" ? "archived" : "current";
  const { data, meta, loading, error, reload } = useLoad(`/content/types/${type.type}/items${query({ q: search, state, page, pageSize: 15 })}`);
  return (
    <div>
      <div className="mb-3 max-w-md"><Input label={`Find the ${type.singular}`} placeholder="Type part of its name" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      <State loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0} emptyText={state === "archived" ? "Nothing has been archived in this category." : "Nothing found."}>
        <div className="adm-card overflow-hidden">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Name</th><th>On the website</th><th>Latest change</th><th>Updated</th><th /></tr></thead>
              <tbody>
                {data?.map((item) => (
                  <tr key={item.id}>
                    <td className="max-w-[340px] font-semibold text-[#173e70]">{item.title}</td>
                    <td><Badge tone={item.isPublished ? "green" : "grey"}>{item.isArchived ? "Archived" : item.isPublished ? "Shown" : "Not shown"}</Badge></td>
                    <td>{item.latest && <StatusBadge status={item.latest.status} />}</td>
                    <td className="whitespace-nowrap">{formatDateTime(item.updatedAt)}</td>
                    <td><button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => onOpen(item.id)}>{action === "remove" ? "Delete or archive" : action === "restore" ? "Restore" : "Change"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPage={setPage} />
        </div>
      </State>
    </div>
  );
}

/** Fixed places on the website (a file, or a piece of wording) that can be replaced. */
function SlotPicker({ type, onItem, onNew }) {
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const slots = useMemo(() => {
    if (type.type === "site_file") return type.keyOptions.map((o) => ({ key: o.value, label: o.label, note: o.value }));
    return websiteTextEntries(footerText).map((e) => ({ key: e.key, label: e.en || e.key, note: e.group, en: e.en, mr: e.mr }));
  }, [type]);
  const needle = search.trim().toLowerCase();
  const found = slots.filter((s) => !needle || `${s.label} ${s.note} ${s.mr ?? ""} ${s.key}`.toLowerCase().includes(needle));

  const choose = async (slot) => {
    setBusy(slot.key);
    try {
      const { data } = await api(`/content/types/${type.type}/by-key${query({ key: slot.key })}`);
      data ? onItem(data.id) : onNew(slot);
    } finally {
      setBusy("");
    }
  };

  return (
    <div>
      <div className="mb-3 max-w-md"><Input label={type.type === "site_file" ? "Which file?" : "Find the wording you want to change"} placeholder="Search by the words shown on the website" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <ul className="adm-card max-h-[460px] divide-y divide-[#edf1f4] overflow-auto">
        {found.slice(0, 60).map((slot) => (
          <li key={slot.key} className="flex items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-[#173e70]">{slot.label}</span><span className="adm-help">{slot.note}</span></span>
            <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" disabled={busy === slot.key} onClick={() => choose(slot)}>Choose</button>
          </li>
        ))}
        {found.length === 0 && <li className="p-6 text-center text-[#5f6b73]">Nothing matches.</li>}
      </ul>
      {found.length > 60 && <p className="adm-help">Showing 60 of {found.length}. Search to narrow the list.</p>}
    </div>
  );
}

export default function ContentManagement() {
  const { data: types, loading, error, reload } = useLoad("/content/types");
  const [params, setParams] = useSearchParams();
  const [slot, setSlot] = useState(null);
  const navigate = useNavigate();
  const type = types?.find((t) => t.type === params.get("type"));
  const action = params.get("action");
  const fixed = type?.keyed === "provided";

  const choose = (next) => {
    setSlot(null);
    setParams(next);
  };
  const open = (id) => navigate(`/admin/content-management/item/${id}${action ? `?do=${action}` : ""}`);
  const create = async (data, submit, key) => {
    const result = await api(`/content/types/${type.type}/items`, { method: "POST", body: { data, submit, ...(key ? { key } : {}) } });
    navigate(`/admin/content-management/item/${result.data.itemId}`, { state: { message: submit ? "Sent for approval." : "Draft saved." } });
  };
  const slotInitial = slot && (type.type === "website_text" ? { label: slot.label.slice(0, 200), text: { en: slot.en, mr: slot.mr } } : { title: slot.label });

  return (
    <>
      <PageHeader title="Website content" description="Choose what you want to work on, then what you would like to do. You do not need any technical knowledge." />
      <State loading={loading} error={error} onRetry={reload} empty={types?.length === 0} emptyText="You have not been given permission for any website content.">
        <section className="adm-card mb-4 p-5">
          <p className={step}>Step 1</p>
          <div className="max-w-xl">
            <Input label="What would you like to manage or change?" as="select" value={type?.type ?? ""} onChange={(e) => choose(e.target.value ? { type: e.target.value } : {})} help={type?.description}>
              <option value="">Choose…</option>
              {types?.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
            </Input>
          </div>
        </section>

        {type && !type.canEdit && (
          <section className="adm-card p-5">You can review and approve {type.label.toLowerCase()}, but not edit them. Open <a className="font-semibold text-[#25845d] underline" href="/admin/approvals">Approvals and history</a>.</section>
        )}

        {type?.canEdit && !fixed && (
          <section className="adm-card mb-4 p-5">
            <p className={step}>Step 2</p>
            <fieldset>
              <legend className="adm-label">What would you like to do?</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {actions.map(({ value, label, icon: Icon, help }) => (
                  <button key={value} type="button" aria-pressed={action === value} onClick={() => choose({ type: type.type, action: value })} className={`rounded-xl border p-4 text-left transition-colors ${action === value ? "border-[#25845d] bg-[#eef7f1]" : "border-[#e3e9ee] bg-white hover:border-[#25845d]"}`}>
                    <Icon size={20} className="mb-2 text-[#25845d]" />
                    <span className="block font-bold text-[#173e70]">{label}</span>
                    <span className="adm-help block">{help}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          </section>
        )}

        {type?.canEdit && fixed && !slot && (
          <section><p className={step}>Step 2</p><SlotPicker key={type.type} type={type} onItem={(id) => navigate(`/admin/content-management/item/${id}`)} onNew={setSlot} /></section>
        )}

        {type?.canEdit && fixed && slot && (
          <section>
            <p className={step}>Step 3: {slot.label}</p>
            <ContentForm key={slot.key} type={type} slotKey={slot.key} initial={slotInitial} onCancel={() => setSlot(null)} onSave={(data, submit) => create(data, submit, slot.key)} />
          </section>
        )}

        {type?.canEdit && !fixed && action === "add" && (
          <section>
            <p className={step}>Step 3: New {type.singular}</p>
            <ContentForm key={type.type} type={type} onSave={create} />
          </section>
        )}

        {type?.canEdit && !fixed && action && action !== "add" && (
          <section><p className={step}>Step 3: Choose the {type.singular}</p><ItemList key={`${type.type}-${action}`} type={type} action={action} onOpen={open} /></section>
        )}
      </State>
    </>
  );
}
