import { useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { Archive, Check, PencilLine, RotateCcw, Send, Upload, X } from "lucide-react";
import { api } from "../../services/apiClient";
import { useAuth } from "../auth";
import Confirm from "../components/Confirm";
import ContentForm from "../components/ContentForm";
import ContentPreview from "../components/ContentPreview";
import { Alert, Badge, Modal, PageHeader, State, StatusBadge, formatDateTime, useAction, useLoad } from "../components/ui";

const operations = { CREATE: "Added", UPDATE: "Changed", ARCHIVE: "Removal", RESTORE: "Restored" };
const OPEN = ["DRAFT", "PENDING", "APPROVED"];

export default function ContentItem() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const { user } = useAuth();
  const item = useLoad(`/content/items/${id}`);
  const types = useLoad("/content/types");
  const [editing, setEditing] = useState(params.get("do") === "modify");
  const [dialog, setDialog] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [message, setMessage] = useState(location.state?.message ?? "");

  const data = item.data;
  const type = types.data?.find((t) => t.type === data?.type);
  const versions = data?.versions ?? [];
  const open = versions.find((v) => OPEN.includes(v.status));
  const live = versions.find((v) => v.id === data?.publishedVersionId);
  const me = user.admin.id;
  const mine = open && (open.createdById === null || open.createdById === me);
  const mayReview = open && (user.admin.isSuperAdmin || (open.createdById !== me && open.submittedById !== me));
  const canModify = type?.canEdit && !open && (!data?.isArchived || type.keyed === "provided");
  const canRemove = type?.canEdit && !open && live && !data?.isArchived;
  const fileNames = (version) => version.files.map((f) => f.originalName).join(", ");

  const done = (text) => {
    setMessage(text);
    setEditing(false);
    setViewing(null);
    item.reload();
    window.dispatchEvent(new Event("tdcc-notifications-changed"));
  };
  const step = (version, name, body, text) => api(`/content/versions/${version.id}/${name}`, { method: "POST", body }).then(() => done(text));

  const save = async (form, submit) => {
    if (open?.status === "DRAFT") await api(`/content/versions/${open.id}`, { method: "PUT", body: { data: form, submit } });
    else await api(`/content/items/${id}/versions`, { method: "POST", body: { operation: "UPDATE", data: form, submit } });
    done(submit ? "Sent for approval. The website keeps showing the current version until this one is published." : "Draft saved.");
  };

  const dialogs = {
    remove: {
      title: data?.type && type?.archiveLabel ? type.archiveLabel : "Delete or archive",
      message: type?.archiveLabel
        ? "A request will be sent for approval. Once published, the website shows its built-in original again."
        : "A request will be sent for approval. Once published, visitors no longer see this entry. It is kept in the history and can be restored; nothing is permanently erased.",
      confirmLabel: "Send for approval",
      danger: true,
      run: () => api(`/content/items/${id}/versions`, { method: "POST", body: { operation: "ARCHIVE", submit: true } }).then(() => done("Removal sent for approval.")),
    },
    approve: { title: "Approve and publish?", message: "The website will show this version immediately.", noteLabel: "Note (optional)", confirmLabel: "Approve and publish", run: (note) => step(open, "approve", { note, publish: true }, "Published.") },
    reject: { title: "Reject this change?", message: "The author will be told why. The website stays as it is.", noteLabel: "Reason", noteRequired: true, confirmLabel: "Reject", danger: true, run: (note) => step(open, "reject", { note }, "Change rejected.") },
    withdraw: { title: open?.status === "DRAFT" ? "Discard this draft?" : "Withdraw this change?", message: "It stays in the history but will not be published.", confirmLabel: open?.status === "DRAFT" ? "Discard draft" : "Withdraw", danger: true, run: (note) => step(open, "withdraw", { note }, "Withdrawn.") },
  };
  const chosen = dialog && dialogs[dialog];
  const action = useAction();

  return (
    <State loading={(item.loading && !data) || (types.loading && !types.data)} error={item.error || types.error} onRetry={item.reload}>
      {data && type && (
        <>
          <PageHeader title={data.title} description={`${type.label}${data.key ? ` · ${data.key}` : ""}`}>
            <Badge tone={data.isArchived ? "grey" : live ? "green" : "amber"}>{data.isArchived ? (type.archiveLabel ? "Original shown" : "Archived") : live ? "On the website" : "Not yet on the website"}</Badge>
            {canModify && !editing && <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing(true)}><PencilLine size={15} /> Change</button>}
            {canRemove && !editing && <button type="button" className="adm-btn adm-btn-danger" onClick={() => setDialog("remove")}><Archive size={15} /> {type.archiveLabel ?? "Delete or archive"}</button>}
          </PageHeader>
          <div className="mb-4 space-y-3">
            <Alert success={message} />
            <Alert error={action.error} />
            {params.get("do") === "restore" && data.isArchived && <p className="rounded-xl bg-[#e6eef8] px-4 py-3 font-medium text-[#173e70]">Choose “Restore” next to the version you want in the history below.</p>}
          </div>

          {open && !editing && (
            <section className="adm-card mb-4 border-l-4 !border-l-[#c98a00] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-bold">{operations[open.operation]} · version {open.versionNo} <StatusBadge status={open.status} /></h2>
                  <p className="adm-help">By {open.submittedName ?? open.createdByName} · {formatDateTime(open.submittedAt ?? open.createdAt)}</p>
                  {open.status === "PENDING" && type.canApprove && !mayReview && <p className="adm-help font-semibold">You wrote or sent this change, so another authorised administrator must approve it.</p>}
                  {open.status === "DRAFT" && !mine && <p className="adm-help">Only its author can edit or send this draft.</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {open.status === "DRAFT" && type.canEdit && mine && (
                    <>
                      <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setEditing(true)}><PencilLine size={15} /> Edit draft</button>
                      <button type="button" className="adm-btn adm-btn-primary" disabled={action.busy} onClick={() => action.run(() => step(open, "submit", {}, "Sent for approval."))}><Send size={15} /> Send for approval</button>
                    </>
                  )}
                  {open.status === "PENDING" && type.canApprove && mayReview && (
                    <>
                      <button type="button" className="adm-btn adm-btn-primary" onClick={() => setDialog("approve")}><Check size={15} /> Approve and publish</button>
                      <button type="button" className="adm-btn adm-btn-secondary" disabled={action.busy} onClick={() => action.run(() => step(open, "approve", { publish: false }, "Approved. Publish it when ready."))}>Approve only</button>
                      <button type="button" className="adm-btn adm-btn-danger" onClick={() => setDialog("reject")}><X size={15} /> Reject</button>
                    </>
                  )}
                  {open.status === "APPROVED" && type.canApprove && <button type="button" className="adm-btn adm-btn-primary" disabled={action.busy} onClick={() => action.run(() => step(open, "publish", {}, "Published."))}><Upload size={15} /> Publish now</button>}
                  {(type.canApprove || (type.canEdit && (mine || open.submittedById === me))) && <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setDialog("withdraw")}>{open.status === "DRAFT" ? "Discard draft" : "Withdraw"}</button>}
                </div>
              </div>
            </section>
          )}

          {editing && type.canEdit ? (
            <ContentForm type={type} slotKey={data.key} initial={(open?.status === "DRAFT" ? open : (live ?? versions[0]))?.data} onSave={save} onCancel={() => setEditing(false)} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {open && <ContentPreview type={type} data={open.data} title={open.operation === "ARCHIVE" ? "Will be removed" : "Proposed version"} />}
              {live && !data.isArchived ? <ContentPreview type={type} data={live.data} title="On the website now" /> : !open && versions[0] && <ContentPreview type={type} data={versions[0].data} title="Last version" />}
            </div>
          )}

          <section className="adm-card mt-4 overflow-hidden">
            <h2 className="px-4 py-3 text-[15px] font-bold">Version history</h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Version</th><th>Change</th><th>Sent by</th><th>Approval</th><th>Publication</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {versions.map((v) => (
                    <tr key={v.id}>
                      <td className="font-semibold">{v.versionNo}</td>
                      <td>{operations[v.operation]}<span className="adm-help block">{formatDateTime(v.createdAt)}</span>{v.files.length > 0 && <span className="adm-help block max-w-[180px] truncate">{fileNames(v)}</span>}</td>
                      <td>{v.submittedName ?? v.createdByName}<span className="adm-help block">{v.submittedAt && formatDateTime(v.submittedAt)}</span></td>
                      <td>{v.reviewedName ?? "—"}<span className="adm-help block">{v.reviewedAt && formatDateTime(v.reviewedAt)}</span>{v.reviewNote && <span className="adm-help block max-w-[220px]">“{v.reviewNote}”</span>}</td>
                      <td>{v.publishedName ?? "—"}<span className="adm-help block">{v.publishedAt && formatDateTime(v.publishedAt)}</span></td>
                      <td><StatusBadge status={v.status} /></td>
                      <td>
                        <div className="flex gap-1.5">
                          <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => setViewing(v)}>View</button>
                          {type.canEdit && !open && ["SUPERSEDED", "REJECTED", "PUBLISHED"].includes(v.status) && (v.status !== "PUBLISHED" || data.isArchived) && (
                            <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" disabled={action.busy} onClick={() => action.run(() => api(`/content/versions/${v.id}/restore`, { method: "POST" }).then(() => done("Restore sent for approval as a new version.")))}><RotateCcw size={13} /> Restore</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="mt-4"><Link to="/admin/content-management" className="font-semibold text-[#25845d]">Back to website content</Link></p>

          {viewing && <Modal title={`Version ${viewing.versionNo}`} onClose={() => setViewing(null)} wide><ContentPreview type={type} data={viewing.data} title={operations[viewing.operation]} /></Modal>}
          {chosen && <Confirm key={dialog} {...chosen} onConfirm={chosen.run} onClose={() => setDialog(null)} />}
        </>
      )}
    </State>
  );
}
