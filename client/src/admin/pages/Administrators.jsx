import { useState } from "react";
import { UserPlus, Pencil, KeyRound, Unlock } from "lucide-react";
import { api, query } from "../../services/apiClient";
import { useAuth } from "../auth";
import { Alert, Badge, Input, Modal, PageHeader, Pagination, State, formatDateTime, useAction, useLoad } from "../components/ui";

const PASSWORD_HELP = "At least 12 characters with upper and lower case letters, a number and a symbol.";

function AdminForm({ admin, roles, onClose, onSaved }) {
  const { user } = useAuth();
  const self = admin?.id === user.admin.id;
  const [form, setForm] = useState(() => ({
    loginId: "", password: "",
    name: admin?.name ?? "", email: admin?.email ?? "", mobile: admin?.mobile ?? "", designation: admin?.designation ?? "",
    isSuperAdmin: admin?.isSuperAdmin ?? false, isActive: admin?.isActive ?? true,
    roleIds: admin?.roles.map((r) => r.id) ?? [],
  }));
  const action = useAction();
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const toggleRole = (id) => setForm((f) => ({ ...f, roleIds: f.roleIds.includes(id) ? f.roleIds.filter((r) => r !== id) : [...f.roleIds, id] }));

  const save = async (e) => {
    e.preventDefault();
    const { loginId, password, isActive, ...rest } = form;
    const result = await action.run(() =>
      admin
        ? api(`/admin/administrators/${admin.id}`, { method: "PUT", body: { ...rest, isActive } })
        : api("/admin/administrators", { method: "POST", body: { ...rest, loginId, password } }),
    );
    if (result.ok) onSaved(admin ? "Changes saved." : `Administrator created. They must change the temporary password at first sign-in.`);
  };
  const f = action.fields;

  return (
    <Modal title={admin ? `Edit ${admin.loginId}` : "Add administrator"} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Alert error={action.error} />
        <div className="grid gap-4 sm:grid-cols-2">
          {!admin && <Input label="Login ID" value={form.loginId} onChange={set("loginId")} error={f.loginId} autoComplete="off" />}
          {!admin && <Input label="Temporary password" type="password" value={form.password} onChange={set("password")} error={f.password} help={PASSWORD_HELP} autoComplete="new-password" />}
          <Input label="Full name" value={form.name} onChange={set("name")} error={f.name} />
          <Input label="Designation" value={form.designation} onChange={set("designation")} error={f.designation} />
          <Input label="Email" type="email" value={form.email} onChange={set("email")} error={f.email} />
          <Input label="Mobile" inputMode="numeric" maxLength={10} value={form.mobile} onChange={set("mobile")} error={f.mobile} />
        </div>
        <fieldset disabled={self}>
          <legend className="adm-label">Roles</legend>
          {roles.length === 0 && <p className="adm-help">No roles exist yet. Create them under Roles and permissions.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {roles.map((role) => (
              <label key={role.id} className="flex items-start gap-2 rounded-lg border border-[#e3e9ee] p-3">
                <input type="checkbox" className="mt-1" checked={form.roleIds.includes(role.id)} onChange={() => toggleRole(role.id)} />
                <span><span className="font-semibold">{role.name}</span><span className="adm-help block">{role.description}</span></span>
              </label>
            ))}
          </div>
          {f.roleIds && <p className="adm-error">{f.roleIds}</p>}
          <div className="mt-3 flex flex-col gap-2">
            {user.admin.isSuperAdmin && <label className="flex items-center gap-2"><input type="checkbox" checked={form.isSuperAdmin} onChange={set("isSuperAdmin")} /> Super Administrator (full access)</label>}
            {admin && <label className="flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={set("isActive")} /> Account is active</label>}
          </div>
          {self && <p className="adm-help">You cannot change your own roles or status.</p>}
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={action.busy}>{admin ? "Save changes" : "Create administrator"}</button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ admin, onClose, onSaved }) {
  const [password, setPassword] = useState("");
  const action = useAction();
  const save = async (e) => {
    e.preventDefault();
    const result = await action.run(() => api(`/admin/administrators/${admin.id}/reset-password`, { method: "POST", body: { password } }));
    if (result.ok) onSaved(`Password reset. ${admin.name} has been signed out and must choose a new password.`);
  };
  return (
    <Modal title={`Reset password: ${admin.loginId}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Alert error={action.error} />
        <Input label="New temporary password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={action.fields.password} help={`${PASSWORD_HELP} Give it to the person directly.`} autoComplete="new-password" />
        <div className="flex justify-end gap-2">
          <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={action.busy || !password}>Reset password</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Administrators() {
  const { can } = useAuth();
  const [filters, setFilters] = useState({ q: "", status: "", page: 1 });
  const { data, meta, loading, error, reload } = useLoad(`/admin/administrators${query(filters)}`);
  const roles = useLoad("/admin/roles");
  const [editing, setEditing] = useState(null); // {mode, admin}
  const [message, setMessage] = useState("");
  const action = useAction();
  const manage = can("admins.manage");
  const saved = (text) => { setEditing(null); setMessage(text); reload(); };
  const unlock = async (admin) => {
    const result = await action.run(() => api(`/admin/administrators/${admin.id}/unlock`, { method: "POST" }));
    if (result.ok) saved(`${admin.name} can sign in again.`);
  };

  return (
    <>
      <PageHeader title="Administrators" description="People who can sign in to this panel, and what they are allowed to do.">
        {manage && <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ mode: "edit", admin: null })}><UserPlus size={16} /> Add administrator</button>}
      </PageHeader>
      <div className="mb-4 space-y-3">
        <Alert error={action.error} success={message} />
        <div className="adm-card grid gap-3 p-4 sm:grid-cols-[2fr_1fr]">
          <Input label="Search" placeholder="Name, login ID or email" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value, page: 1 }))} />
          <Input label="Status" as="select" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}>
            <option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option>
          </Input>
        </div>
      </div>
      <State loading={loading && !data} error={error} onRetry={reload} empty={data?.length === 0} emptyText="No administrators match.">
        <div className="adm-card overflow-hidden">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Name</th><th>Login ID</th><th>Roles</th><th>Status</th><th>Last sign in</th>{manage && <th>Actions</th>}</tr></thead>
              <tbody>
                {data?.map((a) => (
                  <tr key={a.id}>
                    <td><span className="font-semibold text-[#173e70]">{a.name}</span><span className="adm-help block">{a.designation || a.email}</span></td>
                    <td>{a.loginId}</td>
                    <td>{a.isSuperAdmin ? <Badge tone="blue">Super Administrator</Badge> : a.roles.map((r) => r.name).join(", ") || "—"}</td>
                    <td>
                      <Badge tone={a.isActive ? "green" : "grey"}>{a.isActive ? "Active" : "Inactive"}</Badge>{" "}
                      {a.isLocked && <Badge tone="red">Locked</Badge>}
                    </td>
                    <td className="whitespace-nowrap">{formatDateTime(a.lastLoginAt)}</td>
                    {manage && (
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => setEditing({ mode: "edit", admin: a })}><Pencil size={13} /> Edit</button>
                          <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => setEditing({ mode: "password", admin: a })}><KeyRound size={13} /> Reset password</button>
                          {a.isLocked && <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => unlock(a)}><Unlock size={13} /> Unlock</button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </div>
      </State>
      {editing?.mode === "edit" && <AdminForm admin={editing.admin} roles={roles.data ?? []} onClose={() => setEditing(null)} onSaved={saved} />}
      {editing?.mode === "password" && <ResetPassword admin={editing.admin} onClose={() => setEditing(null)} onSaved={saved} />}
    </>
  );
}
