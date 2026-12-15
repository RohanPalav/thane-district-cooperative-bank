import { useCallback, useEffect, useId, useRef, useState } from "react";
import { X, Inbox, Loader2, Eye, EyeOff } from "lucide-react";
import { api } from "../../services/apiClient";
import DatePicker from "./DatePicker";
import Select from "./Select";

/* ---------- data loading ---------- */

export function useLoad(path) {
  const [state, setState] = useState({ path: null, result: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((result) => setState({ path, result, error: null }))
      .catch((error) => {
        if (error.name !== "AbortError") setState({ path, result: null, error });
      });
    return () => controller.abort();
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = state.path === path;
  return {
    data: state.result?.data,
    meta: state.result?.meta,
    error: current ? state.error : null,
    loading: !!path && !current,
    reload,
  };
}

export const formatDateTime = (value) =>
  value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "—";

/* ---------- layout pieces ---------- */

export function PageHeader({ title, description, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13px] text-[#5f6b73]">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function State({ loading, error, empty, emptyText = "Nothing to show yet.", onRetry, children }) {
  if (error) {
    return (
      <div role="alert" className="adm-card p-8 text-center">
        <p className="font-semibold text-[#b42318]">{error.message}</p>
        {onRetry && <button type="button" className="adm-btn adm-btn-secondary mt-4" onClick={onRetry}>Try again</button>}
      </div>
    );
  }
  if (loading) {
    return (
      <div role="status" className="adm-card flex items-center justify-center gap-3 p-10 text-[#5f6b73]">
        <Loader2 className="animate-spin" size={18} /> Loading…
      </div>
    );
  }
  if (empty) {
    return (
      <div className="adm-card flex flex-col items-center gap-2 p-10 text-[#5f6b73]">
        <Inbox size={28} strokeWidth={1.5} />
        <p>{emptyText}</p>
      </div>
    );
  }
  return children;
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-[#5f6b73]">
      <span>{meta.total} record{meta.total === 1 ? "" : "s"} · page {meta.page} of {meta.pages}</span>
      <span className="flex gap-2">
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>Next</button>
      </span>
    </div>
  );
}

const tones = {
  green: "bg-[#e5f3ea] text-[#1d6b4a]",
  blue: "bg-[#e6eef8] text-[#173e70]",
  amber: "bg-[#fdf2d8] text-[#8a5a00]",
  red: "bg-[#fdecea] text-[#a32018]",
  grey: "bg-[#eef1f4] text-[#4d5a66]",
};
const statusTone = {
  NEW: "amber", REVIEWED: "blue", IN_PROGRESS: "blue", RESOLVED: "green", CLOSED: "grey",
  DRAFT: "grey", PENDING: "amber", APPROVED: "blue", REJECTED: "red", PUBLISHED: "green", SUPERSEDED: "grey",
};
export const statusLabel = {
  NEW: "New", REVIEWED: "Reviewed", IN_PROGRESS: "In progress", RESOLVED: "Resolved", CLOSED: "Closed",
  DRAFT: "Draft", PENDING: "Waiting for approval", APPROVED: "Approved, not yet live", REJECTED: "Rejected", PUBLISHED: "Published", SUPERSEDED: "Replaced",
};
export const Badge = ({ tone = "grey", children }) => <span className={`adm-badge ${tones[tone]}`}>{children}</span>;
export const StatusBadge = ({ status }) => <Badge tone={statusTone[status]}>{statusLabel[status] ?? status}</Badge>;

/* ---------- forms ---------- */

export function Input({ label, error, help, as = "input", children, ...props }) {
  const id = useId();
  // Dropdowns and dates use the panel's own controls instead of the browser's.
  const Tag = as === "select" ? Select : props.type === "date" ? DatePicker : as;
  // Password boxes get an eye so the person can check what they typed.
  const isPassword = props.type === "password";
  const [shown, setShown] = useState(false);
  const field = <Tag id={id} className={Tag === Select ? "w-full" : Tag === DatePicker ? undefined : isPassword ? "adm-input pr-12" : "adm-input"} aria-invalid={!!error} aria-describedby={`${id}-note`} {...props} type={isPassword && shown ? "text" : props.type}>{children}</Tag>;
  return (
    <div>
      <label className="adm-label" htmlFor={id}>{label}</label>
      {isPassword ? (
        <div className="relative">
          {field}
          <button type="button" className="adm-login-eye" onClick={() => setShown((v) => !v)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}>
            {shown ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      ) : field}
      <div id={`${id}-note`}>
        {help && <p className="adm-help">{help}</p>}
        {error && <p className="adm-error">{error}</p>}
      </div>
    </div>
  );
}

/** Runs an action once at a time and keeps its errors for the form. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = useCallback(async (action) => {
    setBusy(true);
    setError(null);
    try {
      return { ok: true, value: await action() };
    } catch (caught) {
      setError(caught);
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, fields: error?.fields ?? {}, run, clear: () => setError(null) };
}

export const Alert = ({ error, success }) => {
  if (!error && !success) return null;
  return (
    <p role={error ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-[13px] font-medium ${error ? "bg-[#fdecea] text-[#a32018]" : "bg-[#e5f3ea] text-[#1d6b4a]"}`}>
      {error ? error.message : success}
    </p>
  );
};

/* ---------- dialog ---------- */

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  // The native dialog traps focus, closes on Escape and returns focus afterwards.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      aria-label={title}
      className={`adm-card adm-enter m-auto max-h-[90vh] w-[calc(100%-24px)] p-0 backdrop:bg-[#0d2442]/50 ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      <div className="flex items-center justify-between border-b border-[#e3e9ee] px-6 py-4">
        <h2 className="text-lg font-bold text-[#173e70]">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 hover:bg-[#eef3f1]"><X size={18} /></button>
      </div>
      <div className="p-6 text-[14px] text-[#263238]">{children}</div>
    </dialog>
  );
}
