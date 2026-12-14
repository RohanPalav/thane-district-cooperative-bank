import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { api } from "../../services/apiClient";
import { Alert, Input, Modal, PageHeader, State, useAction, useLoad } from "../components/ui";

function RoleForm({ role, permissions, onClose, onSaved }) {
  const [form, setForm] = useState({ name: role?.name ?? "", description: role?.description ?? "", permissions: role?.permissions ?? [] });
  const action = useAction();
  const toggle = (code) => setForm((f) => ({ ...f, permissions: f.permissions.includes(code) ? f.permissions.filter((c) => c !== code) : [...f.permissions, code] }));
  const groups = Object.groupBy(permissions, (p) => p.groupName);
  const save = async (e) => {
    e.preventDefault();
    const result = await action.run(() => api(role ? `/admin/roles/${role.id}` : "/admin/roles", { method: role ? "PUT" : "POST", body: form }));
    if (result.ok) onSaved();
  };
  return (
    <Modal title={role ? "Edit role" : "New role"} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Alert error={action.error} />
        <Input label="Role name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={action.fields.name} />
        <Input label="What is this role for?" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
        {Object.entries(groups).map(([group, list]) => (
          <fieldset key={group} className="rounded-xl border border-[#e3e9ee] p-4">
            <legend className="px-1 font-bold text-[#173e70]">{group}</legend>
            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
              {list.map((p) => (
                <label key={p.code} className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" checked={form.permissions.includes(p.code)} onChange={() => toggle(p.code)} />
                  {p.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex justify-end gap-2">
          <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={action.busy}>Save role</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Roles() {
  const roles = useLoad("/admin/roles");
  const permissions = useLoad("/admin/roles/permissions");
  const [editing, setEditing] = useState(undefined);
  const [removing, setRemoving] = useState(null);
  const action = useAction();
  const remove = async () => {
    const result = await action.run(() => api(`/admin/roles/${removing.id}`, { method: "DELETE" }));
    setRemoving(null);
    if (result.ok) roles.reload();
  };

  return (
    <>
      <PageHeader title="Roles and permissions" description="A role is a named set of permissions that you can give to administrators.">
        <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing(null)}><Plus size={16} /> New role</button>
      </PageHeader>
      <div className="mb-4"><Alert error={action.error} /></div>
      <State loading={roles.loading && !roles.data} error={roles.error} onRetry={roles.reload} empty={roles.data?.length === 0} emptyText="No roles yet. Create one, then assign it to administrators.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {roles.data?.map((role) => (
            <article key={role.id} className="adm-card p-5">
              <h2 className="text-base font-bold">{role.name}</h2>
              <p className="adm-help">{role.description}</p>
              <p className="my-3 text-[13px]">{role.permissions.length} permissions · {role.adminCount} administrators</p>
              <div className="flex gap-2">
                <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => setEditing(role)}><Pencil size={13} /> Edit</button>
                <button type="button" className="adm-btn adm-btn-danger adm-btn-small" onClick={() => setRemoving(role)}><Trash2 size={13} /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      </State>
      {editing !== undefined && permissions.data && <RoleForm role={editing} permissions={permissions.data} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); roles.reload(); }} />}
      {removing && (
        <Modal title="Delete role?" onClose={() => setRemoving(null)}>
          <p className="mb-5">“{removing.name}” will be deleted. A role can only be deleted when nobody holds it.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setRemoving(null)}>Cancel</button>
            <button type="button" className="adm-btn adm-btn-danger" onClick={remove} disabled={action.busy}>Delete role</button>
          </div>
        </Modal>
      )}
    </>
  );
}
