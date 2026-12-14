import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquareText, CheckCircle2, Users, ClipboardCheck, Globe, FilePen, ArrowRight, BellRing } from "lucide-react";
import { query } from "../../services/apiClient";
import { useAuth } from "../auth";
import { BarList, TrendChart } from "../components/Charts";
import Select from "../components/Select";
import { PageHeader, State, formatDateTime, useLoad } from "../components/ui";

function Stat({ icon: Icon, label, value, note, to, order }) {
  return (
    <Link to={to} className="adm-stat-wrap" style={{ "--i": order }}>
      <div className="adm-card adm-stat flex h-full items-start gap-4 p-5">
        <span className="adm-stat-icon grid h-11 w-11 shrink-0 place-items-center rounded-xl"><Icon size={21} strokeWidth={1.8} /></span>
        <span className="adm-stat-text">
          <span className="block text-[12px] font-semibold text-[#5f6b73]">{label}</span>
          <span className="block text-2xl font-bold text-[#173e70]">{value}</span>
          {note && <span className="block text-[12px] text-[#5f6b73]">{note}</span>}
        </span>
        <ArrowRight size={18} className="adm-stat-arrow" />
      </div>
    </Link>
  );
}

const Panel = ({ title, children }) => (
  <section className="adm-card p-5">
    <h2 className="mb-3 text-[15px] font-bold">{title}</h2>
    {children}
  </section>
);

export default function Dashboard() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useLoad(`/dashboard${query({ days })}`);
  const { enquiries, administrators, content, activity } = data ?? {};

  return (
    <>
      <PageHeader title={`Welcome, ${user.admin.name}`} description="An overview of the website's enquiries, content and activity.">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[#173e70]">
          Period
          <Select className="w-[190px]" aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 12 months</option>
          </Select>
        </div>
      </PageHeader>

      <State loading={loading && !data} error={error} onRetry={reload}>
        {enquiries && enquiries.new > 0 && (
          <div role="status" className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-r from-[#173e70] to-[#25845d] p-5 text-white">
            <BellRing size={26} />
            <p className="flex-1 text-base font-semibold">You have {enquiries.new} new {enquiries.new === 1 ? "enquiry" : "enquiries"} awaiting attention.</p>
            <Link to="/admin/enquiries?status=NEW" className="adm-btn bg-white text-[#173e70]">View enquiries <ArrowRight size={16} /></Link>
          </div>
        )}

        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {enquiries && <Stat order={0} icon={MessageSquareText} label="Total enquiries" value={enquiries.total} note={`${enquiries.new} new · ${enquiries.inProgress} being handled`} to="/admin/enquiries" />}
          {enquiries && <Stat order={1} icon={CheckCircle2} label="Resolved enquiries" value={enquiries.resolved} to="/admin/enquiries?status=RESOLVED" />}
          {administrators && <Stat order={2} icon={Users} label="Administrators" value={administrators.total} note={`${administrators.active} active`} to="/admin/administrators" />}
          {content && <Stat order={3} icon={ClipboardCheck} label="Waiting for approval" value={content.pending} note={`${content.approved} approved, not yet live`} to="/admin/approvals" />}
          {content && <Stat order={4} icon={Globe} label="Published items" value={content.published} to="/admin/content-management" />}
          {content && <Stat order={5} icon={FilePen} label="Drafts" value={content.drafts} to="/admin/approvals?status=DRAFT" />}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {enquiries && <Panel title="Enquiries received"><TrendChart series={enquiries.trend} unit="enquiries" /></Panel>}
          {content && <Panel title="Content published from this panel"><TrendChart series={content.trend} unit="publications" /></Panel>}
          {activity && <Panel title="Administrative activity"><TrendChart series={activity.trend} unit="actions" /></Panel>}
          {content && content.distribution.length > 0 && <Panel title="Published content by category"><BarList items={content.distribution} /></Panel>}
          {content && (
            <Panel title="Recent website updates">
              {content.recent.length === 0 ? <p className="text-[#5f6b73]">No changes have been published from this panel yet.</p> : (
                <ul className="divide-y divide-[#edf1f4]">
                  {content.recent.map((r) => (
                    <li key={r.id} className="py-2.5">
                      <Link to={`/admin/content-management/item/${r.itemId}`} className="font-semibold text-[#173e70] hover:text-[#25845d]">{r.title}</Link>
                      <p className="text-[12px] text-[#5f6b73]">{r.category} · {r.operation === "ARCHIVE" ? "removed" : "published"} by {r.by} · {formatDateTime(r.at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
          {activity && (
            <Panel title="Recent administrative activity">
              <ul className="divide-y divide-[#edf1f4]">
                {activity.recent.map((a) => (
                  <li key={a.id} className="py-2.5">
                    <p>{a.summary}</p>
                    <p className="text-[12px] text-[#5f6b73]">{a.actorName} · {formatDateTime(a.createdAt)}</p>
                  </li>
                ))}
              </ul>
              <Link to="/admin/audit-logs" className="mt-2 inline-block text-[13px] font-semibold text-[#25845d]">Open audit logs</Link>
            </Panel>
          )}
        </div>
      </State>
    </>
  );
}
