import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCheck } from "lucide-react";
import { api, query } from "../../services/apiClient";
import { useAuth } from "../auth";
import Select from "../components/Select";
import { Badge, PageHeader, Pagination, State, formatDateTime, useLoad } from "../components/ui";

const types = {
  ENQUIRY: "Enquiry",
  CONTENT_SUBMITTED: "Approval needed",
  CONTENT_APPROVED: "Approved",
  CONTENT_REJECTED: "Rejected",
  CONTENT_PUBLISHED: "Published",
  ADMIN: "Administrator",
  SECURITY: "Security",
};
const changed = () => window.dispatchEvent(new Event("tdcc-notifications-changed"));

export function NotificationList() {
  const { user } = useAuth();
  const [filter, setFilter] = useState("all");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useLoad(`/notifications${query({ filter, type, page })}`);

  const readAll = async () => {
    await api("/notifications/read-all", { method: "POST" });
    reload();
    changed();
  };

  return (
    <>
      <PageHeader title="Notifications">
        <Select aria-label="Show" className="w-44" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
          <option value="all">All</option><option value="unread">Unread only</option>
        </Select>
        {/* Only the Super Administrator receives more than one kind. */}
        {user.admin.isSuperAdmin && (
          <Select aria-label="Kind" className="w-56" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            <option value="">Every kind</option>{Object.entries(types).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        )}
        <button type="button" className="adm-btn adm-btn-secondary" onClick={readAll}><CheckCheck size={16} /> Mark all as read</button>
      </PageHeader>
      <State loading={loading} error={error} onRetry={reload} empty={data?.length === 0} emptyText="You have no notifications.">
        <div className="adm-card overflow-hidden">
          <ul className="divide-y divide-[#edf1f4]">
            {data?.map((n) => (
              <li key={n.id}>
                <Link to={`/admin/notifications/${n.id}`} className={`flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-[#f5f9f7] ${n.isRead ? "" : "bg-[#f1f8f4]"}`}>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-[#25845d]"}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className={`block ${n.isRead ? "" : "font-bold text-[#173e70]"}`}>{n.title}{!n.isRead && <span className="sr-only"> (unread)</span>}</span>
                    <span className="block truncate text-[13px] text-[#5f6b73]">{n.body}</span>
                  </span>
                  <Badge tone="blue">{types[n.type] ?? n.type}</Badge>
                  <span className="text-[12px] text-[#5f6b73]">{formatDateTime(n.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination meta={meta} onPage={setPage} />
        </div>
      </State>
    </>
  );
}

export function NotificationDetail() {
  const { id } = useParams();
  const { data: n, loading, error } = useLoad(`/notifications/${id}`);

  useEffect(() => {
    if (n && !n.isRead) api(`/notifications/${n.id}/read`, { method: "POST" }).then(changed).catch(() => {});
  }, [n]);

  return (
    <State loading={loading} error={error}>
      {n && (
        <>
          <PageHeader title={n.title} description={`${types[n.type] ?? n.type} · ${formatDateTime(n.createdAt)}`} />
          <div className="adm-card p-6">
            <p className="mb-5 text-base">{n.body}</p>
            <div className="flex flex-wrap gap-2">
              {n.link && <Link to={n.link} className="adm-btn adm-btn-primary">Open related page <ArrowRight size={16} /></Link>}
              <Link to="/admin/notifications" className="adm-btn adm-btn-secondary">All notifications</Link>
            </div>
          </div>
        </>
      )}
    </State>
  );
}
