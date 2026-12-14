import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { query } from "../../services/apiClient";
import { Input, Modal, PageHeader, Pagination, State, formatDateTime, useLoad } from "../components/ui";

const readable = (code) => code.replaceAll("_", " ").toLowerCase();
const columns = [["createdAt", "When"], ["actorName", "Who"], ["action", "Action"], ["module", "Area"]];

function Detail({ id, onClose }) {
  const { data, loading, error } = useLoad(`/audit-logs/${id}`);
  return (
    <Modal title="Audit record" onClose={onClose} wide>
      <State loading={loading} error={error}>
        {data && (
          <dl className="space-y-3">
            {[["When", formatDateTime(data.createdAt)], ["Who", data.actorName], ["Action", readable(data.action)], ["Area", data.module], ["Record", data.recordId], ["Summary", data.summary], ["IP address", data.ip], ["Browser", data.userAgent]].map(
              ([label, value]) => value && <div key={label} className="grid gap-1 sm:grid-cols-[120px_1fr]"><dt className="font-semibold text-[#5f6b73]">{label}</dt><dd className="break-words">{value}</dd></div>,
            )}
            {[["Previous values", data.before], ["New values", data.after], ["Additional details", data.context]].map(
              ([label, value]) => value && (
                <div key={label}>
                  <dt className="mb-1 font-semibold text-[#5f6b73]">{label}</dt>
                  <dd><pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[#f5f8fa] p-3 text-[12px]">{JSON.stringify(value, null, 2)}</pre></dd>
                </div>
              ),
            )}
          </dl>
        )}
      </State>
    </Modal>
  );
}

export default function AuditLogs() {
  const [filters, setFilters] = useState({ q: "", module: "", action: "", from: "", to: "", sort: "createdAt", direction: "desc", page: 1 });
  const { data, meta, loading, error, reload } = useLoad(`/audit-logs${query(filters)}`);
  const options = useLoad("/audit-logs/filters");
  const [open, setOpen] = useState(null);
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value, page: 1 }));
  const sortBy = (key) => setFilters((f) => ({ ...f, sort: key, direction: f.sort === key && f.direction === "desc" ? "asc" : "desc", page: 1 }));

  return (
    <>
      <PageHeader title="Audit logs" description="A permanent record of administrative activity. It cannot be edited or deleted." />
      <div className="adm-card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input label="Search" placeholder="Person, record, IP…" value={filters.q} onChange={set("q")} />
        <Input label="Area" as="select" value={filters.module} onChange={set("module")}>
          <option value="">All</option>{options.data?.modules.map((m) => <option key={m}>{m}</option>)}
        </Input>
        <Input label="Action" as="select" value={filters.action} onChange={set("action")}>
          <option value="">All</option>{options.data?.actions.map((a) => <option key={a} value={a}>{readable(a)}</option>)}
        </Input>
        <Input label="From date" type="date" value={filters.from} onChange={set("from")} />
        <Input label="To date" type="date" value={filters.to} onChange={set("to")} />
      </div>
      <State loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0} emptyText="No records match.">
        <div className="adm-card overflow-hidden">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  {columns.map(([key, label]) => (
                    <th key={key} aria-sort={filters.sort === key ? (filters.direction === "asc" ? "ascending" : "descending") : "none"}>
                      <button type="button" className="inline-flex items-center gap-1 font-bold uppercase" onClick={() => sortBy(key)}>
                        {label} {filters.sort === key && (filters.direction === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                      </button>
                    </th>
                  ))}
                  <th>Summary</th><th />
                </tr>
              </thead>
              <tbody>
                {data?.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap">{formatDateTime(row.createdAt)}</td>
                    <td>{row.actorName}</td>
                    <td className="capitalize">{readable(row.action)}</td>
                    <td className="capitalize">{row.module}</td>
                    <td>{row.summary}</td>
                    <td><button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => setOpen(row.id)}>Details</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </div>
      </State>
      {open && <Detail id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
