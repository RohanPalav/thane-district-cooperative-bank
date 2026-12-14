import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, query } from "../../services/apiClient";
import { useAuth } from "../auth";
import Confirm from "../components/Confirm";
import { Alert, Input, PageHeader, Pagination, State, StatusBadge, formatDateTime, useLoad } from "../components/ui";

const tabs = [["PENDING", "Waiting for approval"], ["APPROVED", "Approved, not live"], ["DRAFT", "Drafts"], ["ALL", "All history"]];
const operations = { CREATE: "New", UPDATE: "Change", ARCHIVE: "Removal", RESTORE: "Restore" };

export default function Approvals() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "PENDING";
  const type = params.get("type") ?? "";
  const page = params.get("page") ?? 1;
  const types = useLoad("/content/types");
  const { data, meta, loading, error, reload } = useLoad(`/content/versions${query({ status: status === "ALL" ? "" : status, type, page })}`);
  const set = (next) => setParams({ status, ...(type ? { type } : {}), ...next }, { replace: true });
  const label = (name) => types.data?.find((t) => t.type === name)?.label ?? name;
  const { user } = useAuth();
  const [chosen, setChosen] = useState(null);
  const [message, setMessage] = useState("");
  const me = user.admin.id;
  const canApprove = (v) => types.data?.find((t) => t.type === v.item.type)?.canApprove;
  const mayReview = (v) => v.status === "PENDING" && canApprove(v) && (user.admin.isSuperAdmin || (v.createdById !== me && v.submittedById !== me));

  const step = (v, name, body, text) => api(`/content/versions/${v.id}/${name}`, { method: "POST", body }).then(() => {
    setMessage(`${v.item.title}: ${text}`);
    reload();
    window.dispatchEvent(new Event("tdcc-notifications-changed"));
  });
  const dialogs = {
    approve: (v) => ({ title: "Approve and publish?", message: `“${v.item.title}” will show on the website immediately. Use Open first if you have not compared the two versions.`, noteLabel: "Note (optional)", confirmLabel: "Approve and publish", onConfirm: (note) => step(v, "approve", { note, publish: true }, "published.") }),
    reject: (v) => ({ title: "Reject this change?", message: "The author will be told why. The website stays as it is.", noteLabel: "Reason", noteRequired: true, confirmLabel: "Reject", danger: true, onConfirm: (note) => step(v, "reject", { note }, "change rejected.") }),
    publish: (v) => ({ title: "Publish now?", message: `“${v.item.title}” will show on the website immediately.`, confirmLabel: "Publish now", onConfirm: () => step(v, "publish", {}, "published.") }),
  };

  return (
    <>
      <PageHeader title="Approvals and history" description="Changes to the website, who made them, and who approved them." />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {tabs.map(([value, text]) => (
            <button key={value} type="button" aria-pressed={status === value} className={`adm-btn ${status === value ? "adm-btn-primary" : "adm-btn-secondary"}`} onClick={() => setParams({ status: value, ...(type ? { type } : {}) }, { replace: true })}>{text}</button>
          ))}
        </div>
        <div className="w-full sm:w-64">
          <Input label="Category" as="select" value={type} onChange={(e) => setParams({ status, ...(e.target.value ? { type: e.target.value } : {}) }, { replace: true })}>
            <option value="">All categories</option>{types.data?.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
          </Input>
        </div>
      </div>
      <div className="mb-3"><Alert success={message} /></div>
      <State loading={loading} error={error} onRetry={reload} empty={data?.length === 0} emptyText={status === "PENDING" ? "Nothing is waiting for approval." : "Nothing to show."}>
        <div className="adm-card overflow-hidden">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Title</th><th>Category</th><th>Change</th><th>Version</th><th>By</th><th>Updated</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data?.map((v) => (
                  <tr key={v.id}>
                    <td className="max-w-[280px] font-semibold text-[#173e70]">{v.item.title}</td>
                    <td>{label(v.item.type)}</td>
                    <td>{operations[v.operation]}</td>
                    <td>{v.versionNo}</td>
                    <td>{v.submittedName ?? v.createdByName}</td>
                    <td className="whitespace-nowrap">{formatDateTime(v.updatedAt)}</td>
                    <td><StatusBadge status={v.status} /></td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Link className="adm-btn adm-btn-secondary adm-btn-small" to={`/admin/content-management/item/${v.item.id}`}>Open</Link>
                        {mayReview(v) && (
                          <>
                            <button type="button" className="adm-btn adm-btn-primary adm-btn-small" onClick={() => setChosen({ kind: "approve", v })}>Approve</button>
                            <button type="button" className="adm-btn adm-btn-danger adm-btn-small" onClick={() => setChosen({ kind: "reject", v })}>Reject</button>
                          </>
                        )}
                        {v.status === "APPROVED" && canApprove(v) && <button type="button" className="adm-btn adm-btn-primary adm-btn-small" onClick={() => setChosen({ kind: "publish", v })}>Publish</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPage={(p) => set({ page: p })} />
        </div>
      </State>
      {chosen && <Confirm key={`${chosen.kind}-${chosen.v.id}`} {...dialogs[chosen.kind](chosen.v)} onClose={() => setChosen(null)} />}
    </>
  );
}
