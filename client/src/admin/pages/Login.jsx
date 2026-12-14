import { useCallback, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { RefreshCw, ShieldCheck, ArrowRight, Eye, EyeOff } from "lucide-react";
import { api, setCsrfToken } from "../../services/apiClient";
import { useAuth } from "../auth";
import { JUST_SIGNED_IN } from "../components/signInFlag";
import { Alert, Input, useAction } from "../components/ui";

const logo = "/tdcc-bank-logo.png";

function BrandPanel() {
  return (
    <aside className="adm-login-brand">
      <span className="adm-login-ring -left-28 -top-28 h-96 w-96" />
      <span className="adm-login-ring -bottom-48 -right-48 h-[34rem] w-[34rem]" />
      <div className="relative w-full max-w-[520px]">
        <div className="mb-16 flex items-center gap-5">
          <span className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-white p-2.5 shadow-lg">
            <img src={logo} alt="" className="h-full w-full object-contain" />
          </span>
          <p className="text-[21px] leading-snug">
            <span className="block text-[29px] font-bold">Thane District</span>
            Central Co-operative Bank Ltd.
          </p>
        </div>
        <p className="mb-5 text-[13px] font-semibold uppercase tracking-[0.18em] text-[#8fd3ad]">Banking Administration</p>
        <p className="mb-7 text-[clamp(2.25rem,3.6vw,3.6rem)] font-bold leading-[1.2]">
          Managing banking operations with <span className="text-[#8fd3ad]">confidence.</span>
        </p>
        <p className="mb-10 text-base leading-8 text-white/75">
          A secure administrative workspace designed to support the operations, services, and digital infrastructure of the bank.
        </p>
        <p className="flex items-center gap-3 text-sm font-semibold"><ShieldCheck size={20} className="text-[#8fd3ad]" /> Secure Administrative Access</p>
        <p className="mt-4 text-xs text-white/55">Thane District Central Co-operative Bank Ltd.</p>
      </div>
    </aside>
  );
}

export default function Login() {
  const { user, refresh } = useAuth();
  const location = useLocation();
  const [captcha, setCaptcha] = useState(null);
  const [form, setForm] = useState({ loginId: "", password: "", captcha: "", otp: "" });
  const [challengeId, setChallengeId] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const { busy, error, fields, run, clear } = useAction();

  const newCaptcha = useCallback(() => {
    setForm((f) => ({ ...f, captcha: "" }));
    api("/auth/captcha").then((r) => setCaptcha(r.data)).catch(() => setCaptcha(null));
  }, []);
  useEffect(() => newCaptcha(), [newCaptcha]);

  if (user) return <Navigate to={location.state?.from ?? "/admin/dashboard"} replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submitPassword = async (e) => {
    e.preventDefault();
    const result = await run(() => api("/auth/login", { method: "POST", body: { loginId: form.loginId, password: form.password, captchaId: captcha?.captchaId, captcha: form.captcha } }));
    if (result.ok) setChallengeId(result.value.data.challengeId);
    else newCaptcha();
  };

  const startAgain = () => {
    clear();
    setChallengeId(null);
    setForm((f) => ({ ...f, password: "", otp: "" }));
    newCaptcha();
  };

  const submitOtp = async (e) => {
    e.preventDefault();
    const result = await run(() => api("/auth/verify-otp", { method: "POST", body: { challengeId, otp: form.otp } }));
    if (result.ok) {
      setCsrfToken(result.value.data.csrfToken);
      sessionStorage.setItem(JUST_SIGNED_IN, "1");
      await refresh();
    }
  };

  return (
    <div className="adm adm-login">
      <BrandPanel />
      <main className="flex flex-col items-center justify-center px-5 py-10">
        <div className="adm-enter w-full max-w-[550px]">
          <img src={logo} alt="Thane District Central Co-operative Bank" className="mx-auto mb-6 h-20 w-20 lg:hidden" />
          <p className="text-[13px] font-semibold uppercase tracking-[0.15em] text-[#25845d]">Administrator Portal</p>
          <h1 className="mt-2 text-4xl font-bold sm:text-[44px]">{challengeId ? "Verify it's you" : "Welcome back"}</h1>
          <p className="mt-3 text-[15px] text-[#5f6b73]">
            {challengeId ? "Enter the one-time password to finish signing in." : "Sign in to access the bank's administrative dashboard."}
          </p>

          <div className="adm-card adm-login-card mt-8 p-6 sm:p-9">
            {!challengeId ? (
              <form onSubmit={submitPassword} className="space-y-5" noValidate>
                <Alert error={error} />
                <Input label="Login ID" placeholder="Enter your Login ID" autoComplete="username" value={form.loginId} onChange={set("loginId")} error={fields.loginId} required autoFocus />
                <div>
                  <label className="adm-label" htmlFor="login-password">Password</label>
                  <div className="relative">
                    <input id="login-password" className="adm-input pr-12" type={showPassword ? "text" : "password"} placeholder="Enter your password" autoComplete="current-password" value={form.password} onChange={set("password")} aria-invalid={!!fields.password} required />
                    <button type="button" className="adm-login-eye" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  {fields.password && <p className="adm-error">{fields.password}</p>}
                </div>
                <div>
                  <p className="adm-label">Security CAPTCHA</p>
                  <div className="mb-3 flex items-stretch gap-3">
                    <div className="adm-captcha">
                      {captcha ? <img src={captcha.image} alt="CAPTCHA: type the six digits shown" width="200" height="56" /> : <span className="text-[12px] text-[#b42318]">CAPTCHA unavailable</span>}
                    </div>
                    <button type="button" onClick={newCaptcha} className="adm-btn adm-btn-secondary w-14 shrink-0" aria-label="Get a new code" title="Get a new code"><RefreshCw size={20} /></button>
                  </div>
                  <input className="adm-input" aria-label="Enter the six-digit CAPTCHA" placeholder="Enter the six-digit CAPTCHA" inputMode="numeric" autoComplete="off" maxLength={6} value={form.captcha} onChange={set("captcha")} aria-invalid={!!fields.captcha} required />
                  {fields.captcha && <p className="adm-error">{fields.captcha}</p>}
                </div>
                <button type="submit" className="adm-btn adm-btn-primary adm-login-submit" disabled={busy || !captcha}>Sign In <ArrowRight size={18} /></button>
              </form>
            ) : (
              <form onSubmit={submitOtp} className="space-y-5" noValidate>
                <Alert error={error} />
                <Input label="6-digit OTP" placeholder="Enter the OTP" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={form.otp} onChange={set("otp")} error={fields.otp} required autoFocus />
                <button type="submit" className="adm-btn adm-btn-primary adm-login-submit" disabled={busy}><ShieldCheck size={18} /> Verify and sign in</button>
                <button type="button" className="adm-btn adm-btn-secondary w-full" onClick={startAgain}>Start again</button>
              </form>
            )}
          </div>

          <p className="mt-6 flex gap-3 text-[13px] leading-6 text-[#5f6b73]">
            <ShieldCheck size={20} className="mt-0.5 shrink-0 text-[#25845d]" />
            Your session is protected through secure authentication. Do not share your login credentials or OTP with anyone.
          </p>
          <p className="mt-8 text-center text-xs text-[#8a949c]">© {new Date().getFullYear()} Thane District Central Co-operative Bank Ltd. All rights reserved.</p>
        </div>
      </main>
    </div>
  );
}
