import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Eye } from "lucide-react";
import { api, query } from "../../services/apiClient";
import { useAuth } from "../auth";
import { Alert, Input, PageHeader, Pagination, State, StatusBadge, formatDateTime, statusLabel, useAction, useLoad } from "../components/ui";

const types = { CALLBACK: "Call-back request", CONTACT: "Contact enquiry", SERVICE_REGISTRATION: "Service registration" };
const statuses = ["NEW", "REVIEWED", "IN_PROGRESS", "RESOLVED", "CLOSED"];

export function EnquiryList() {
  const [params, setParams] = useSearchParams();
  const filters = { q: params.get("q") ?? "", status: params.get("status") ?? "", type: params.get("type") ?? "", from: params.get("from") ?? "", to: params.get("to") ?? "", page: params.get("page") ?? 1 };
  const { data, meta, loading, error, reload } = useLoad(`/enquiries${query(filters)}`);
  const set = (key, value) => setParams((p) => {
    const next = new URLSearchParams(p);
    value ? next.set(key, value) : next.delete(key);
    if (key !== "page") next.delete("page");
    return next;
  }, { replace: true });

  return (
    <>
      <PageHeader title="Enquiries" description="Messages sent by visitors through the website forms." />
      <div className="adm-card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input label="Search" placeholder="Name, reference, phone…" value={filters.q} onChange={(e) => set("q", e.target.value)} />
        <Input label="Status" as="select" value={filters.status} onChange={(e) => set("status", e.target.value)}>
          <option value="">All</option>{statuses.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
        </Input>
        <Input label="Kind" as="select" value={filters.type} onChange={(e) => set("type", e.target.value)}>
          <option value="">All</option>{Object.entries(types).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Input>
        <Input label="From date" type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />
        <Input label="To date" type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />
      </div>
      <State loading={loading} error={error} onRetry={reload} empty={data?.length === 0} emptyText="No enquiries match.">
        <div className="adm-card overflow-hidden">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Reference</th><th>Name</th><th>Kind</th><th>Contact</th><th>Received</th><th>Status</th></tr></thead>
              <tbody>
                {data?.map((e) => (
                  <tr key={e.id}>
                    <td><Link to={`/admin/enquiries/${e.id}`} className="font-semibold text-[#173e70] underline-offset-2 hover:underline">{e.reference}</Link></td>
                    <td>{e.name}</td>
                    <td>{types[e.type]}</td>
                    <td>{e.mobile ?? (e.accountLast4 ? `A/c ••••${e.accountLast4}` : "—")}</td>
                    <td className="whitespace-nowrap">{formatDateTime(e.createdAt)}</td>
                    <td><StatusBadge status={e.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPage={(p) => set("page", p)} />
        </div>
      </State>
    </>
  );
}

export function EnquiryDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const { data: e, loading, error, reload } = useLoad(`/enquiries/${id}`);
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  const [secret, setSecret] = useState(null);
  const action = useAction();

  const save = async (event) => {
    event.preventDefault();
    const result = await action.run(() => api(`/enquiries/${id}`, { method: "PATCH", body: { ...(status ? { status } : {}), note } }));
    if (result.ok) {
      setStatus("");
      setNote("");
      reload();
    }
  };
  const reveal = async () => {
    const result = await action.run(() => api(`/enquiries/${id}/reveal`, { method: "POST" }));
    if (result.ok) setSecret(result.value.data);
  };
  const row = (label, value) => value && (
    <div><dt className="text-[12px] font-semibold text-[#5f6b73]">{label}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd></div>
  );

  return (
    <State loading={loading && !e} error={error} onRetry={reload}>
      {e && (
        <>
          <PageHeader title={e.reference} description={types[e.type]}><StatusBadge status={e.status} /></PageHeader>
          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <section className="adm-card p-5">
              <dl className="grid gap-4 sm:grid-cols-2">
                {row("Name", e.name)}
                {row("Mobile", e.mobile)}
                {row("Email", e.email)}
                {row("Service requested", e.serviceType)}
                {row("Received", formatDateTime(e.createdAt))}
                {row("Website language", e.language === "mr" ? "Marathi" : "English")}
                <div className="sm:col-span-2">{row("Message", e.message)}</div>
                {e.hasSensitive && row("Customer number", secret?.customerNumber ?? "Hidden")}
                {e.hasSensitive && row("Account number", secret?.accountNumber ?? `••••${e.accountLast4}`)}
              </dl>
              {e.hasSensitive && !secret && can("enquiries.sensitive") && (
                <button type="button" className="adm-btn adm-btn-secondary mt-4" onClick={reveal} disabled={action.busy}><Eye size={15} /> Show numbers (this is recorded)</button>
              )}
            </section>

            <div className="space-y-4">
              {can("enquiries.manage") && (
                <form onSubmit={save} className="adm-card space-y-3 p-5">
                  <h2 className="text-[15px] font-bold">Update this enquiry</h2>
                  <Alert error={action.error} />
                  <Input label="New status" as="select" value={status} onChange={(ev) => setStatus(ev.target.value)}>
                    <option value="">Keep “{statusLabel[e.status]}”</option>
                    {statuses.filter((s) => s !== "NEW" && s !== e.status).map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
                  </Input>
                  <Input label="Note (optional)" as="textarea" maxLength={1000} value={note} onChange={(ev) => setNote(ev.target.value)} />
                  <button type="submit" className="adm-btn adm-btn-primary" disabled={action.busy || (!status && !note.trim())}>Save</button>
                </form>
              )}
              <section className="adm-card p-5">
                <h2 className="mb-3 text-[15px] font-bold">History</h2>
                <ol className="space-y-3 border-l-2 border-[#e5f3ea] pl-4">
                  {e.events.map((ev) => (
                    <li key={ev.id}>
                      <p className="font-semibold">{ev.toStatus ? statusLabel[ev.toStatus] : "Note"}</p>
                      {ev.note && <p className="whitespace-pre-wrap">{ev.note}</p>}
                      <p className="text-[12px] text-[#5f6b73]">{ev.actorName} · {formatDateTime(ev.createdAt)}</p>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        </>
      )}
    </State>
  );
}
