import { useEffect, useState } from "react";
import { api, setCsrfToken } from "../../services/apiClient";
import { useAuth } from "../auth";
import { Alert, Badge, Input, PageHeader, State, formatDateTime, useAction, useLoad } from "../components/ui";

const empty = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function Profile() {
  const { user, refresh } = useAuth();
  const { data, loading, error, reload } = useLoad("/profile");
  const [details, setDetails] = useState({ name: "", email: "", mobile: "" });
  const [password, setPassword] = useState(empty);
  const save = useAction();
  const change = useAction();
  const [savedText, setSavedText] = useState("");
  const [changedText, setChangedText] = useState("");

  useEffect(() => {
    if (data) setDetails({ name: data.name, email: data.email ?? "", mobile: data.mobile ?? "" });
  }, [data]);

  const saveDetails = async (e) => {
    e.preventDefault();
    setSavedText("");
    const result = await save.run(() => api("/profile", { method: "PATCH", body: details }));
    if (result.ok) {
      setSavedText("Your details were saved.");
      reload();
      refresh();
    }
  };
  const changePassword = async (e) => {
    e.preventDefault();
    setChangedText("");
    const result = await change.run(() => api("/profile/password", { method: "POST", body: password }));
    if (result.ok) {
      setCsrfToken(result.value.data.csrfToken);
      setPassword(empty);
      setChangedText("Password changed. Other devices have been signed out.");
      await refresh();
      reload();
    }
  };
  const bind = (set, key) => (e) => set((v) => ({ ...v, [key]: e.target.value }));
  const facts = data && [
    ["Login ID", data.loginId],
    ["Role", data.isSuperAdmin ? "Super Administrator" : data.roles.join(", ") || "No role assigned"],
    ["Designation", data.designation || "—"],
    ["Account created", formatDateTime(data.createdAt)],
    ["Last sign in", formatDateTime(data.lastLoginAt)],
    ["Password last changed", formatDateTime(data.passwordChangedAt)],
  ];

  return (
    <>
      <PageHeader title="My profile" />
      {user.admin.mustChangePassword && <p role="alert" className="mb-4 rounded-xl bg-[#fdf2d8] px-4 py-3 font-semibold text-[#8a5a00]">You are using a temporary password. Choose your own password to continue.</p>}
      <State loading={loading && !data} error={error} onRetry={reload}>
        {data && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <section className="adm-card p-5">
                <div className="mb-3 flex items-center justify-between"><h2 className="text-[15px] font-bold">Account</h2><Badge tone="green">{data.isActive ? "Active" : "Inactive"}</Badge></div>
                <dl className="space-y-2">
                  {facts.map(([label, value]) => <div key={label} className="grid grid-cols-[160px_1fr] gap-2"><dt className="text-[#5f6b73]">{label}</dt><dd className="font-medium">{value}</dd></div>)}
                </dl>
              </section>
              {!user.admin.mustChangePassword && (
                <form onSubmit={saveDetails} className="adm-card space-y-3 p-5" noValidate>
                  <h2 className="text-[15px] font-bold">Personal details</h2>
                  <Alert error={save.error} success={savedText} />
                  <Input label="Full name" value={details.name} onChange={bind(setDetails, "name")} error={save.fields.name} />
                  <Input label="Email" type="email" value={details.email} onChange={bind(setDetails, "email")} error={save.fields.email} />
                  <Input label="Mobile" inputMode="numeric" maxLength={10} value={details.mobile} onChange={bind(setDetails, "mobile")} error={save.fields.mobile} />
                  <button type="submit" className="adm-btn adm-btn-primary" disabled={save.busy}>Save details</button>
                </form>
              )}
            </div>
            <form onSubmit={changePassword} className="adm-card h-fit space-y-3 p-5" noValidate>
              <h2 className="text-[15px] font-bold">Change password</h2>
              <Alert error={change.error} success={changedText} />
              <Input label="Current password" type="password" autoComplete="current-password" value={password.currentPassword} onChange={bind(setPassword, "currentPassword")} error={change.fields.currentPassword} />
              <Input label="New password" type="password" autoComplete="new-password" value={password.newPassword} onChange={bind(setPassword, "newPassword")} error={change.fields.newPassword} help="At least 12 characters with upper and lower case letters, a number and a symbol." />
              <Input label="Confirm new password" type="password" autoComplete="new-password" value={password.confirmPassword} onChange={bind(setPassword, "confirmPassword")} error={change.fields.confirmPassword} />
              <button type="submit" className="adm-btn adm-btn-primary" disabled={change.busy}>Change password</button>
            </form>
          </div>
        )}
      </State>
    </>
  );
}
