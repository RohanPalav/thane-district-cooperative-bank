import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { usePopup } from "./usePopup";

// Calendar days are handled in UTC so no time zone can move a date to the day before.
const parse = (iso) => new Date(`${iso}T00:00:00Z`);
const toIso = (date) => date.toISOString().slice(0, 10);
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const format = (iso, options) => new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(parse(iso));

const addDays = (iso, n) => {
  const date = parse(iso);
  date.setUTCDate(date.getUTCDate() + n);
  return toIso(date);
};
const addMonths = (iso, n) => {
  const date = parse(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + n);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return toIso(date);
};

/** Date field with a calendar in the panel's own style. The value is "YYYY-MM-DD" or "". */
export default function DatePicker({ value, onChange, ...props }) {
  const trigger = useRef(null);
  const grid = useRef(null);
  const moved = useRef(false);
  const [cursor, setCursor] = useState(() => value || today());
  const { root, open, setOpen, onBlur, className: popup } = usePopup(300, 360);

  // Focus follows the highlighted day when it is reached with the keyboard or on opening.
  useEffect(() => {
    if (open && moved.current) grid.current?.querySelector(`[data-day="${cursor}"]`)?.focus();
    moved.current = false;
  }, [open, cursor]);

  const show = () => {
    moved.current = true;
    setCursor(value || today());
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current.focus();
  };
  const pick = (iso) => {
    onChange({ target: { value: iso } });
    close();
  };
  const go = (iso) => {
    moved.current = true;
    setCursor(iso);
  };

  const onGridKey = (e) => {
    const keys = { ArrowLeft: () => addDays(cursor, -1), ArrowRight: () => addDays(cursor, 1), ArrowUp: () => addDays(cursor, -7), ArrowDown: () => addDays(cursor, 7), PageUp: () => addMonths(cursor, -1), PageDown: () => addMonths(cursor, 1) };
    if (!keys[e.key]) return;
    e.preventDefault();
    go(keys[e.key]());
  };

  const first = `${cursor.slice(0, 8)}01`;
  const start = addDays(first, -parse(first).getUTCDay());
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const jump = (months, Icon, label) => (
    <button type="button" className="adm-cal-nav" aria-label={label} title={label} onClick={() => setCursor(addMonths(cursor, months))}><Icon size={16} /></button>
  );

  return (
    <div
      className="relative"
      ref={root}
      onBlur={onBlur}
      onKeyDown={(e) => { if (open && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }}
    >
      <button {...props} ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} className="adm-input adm-trigger" onClick={() => (open ? setOpen(false) : show())}>
        <span className={value ? "" : "text-[#8a949c]"}>{value ? format(value, { day: "2-digit", month: "short", year: "numeric" }) : "Select date"}</span>
        <CalendarDays size={17} className="adm-chevron" />
      </button>
      {open && (
        <div role="dialog" aria-label="Choose a date" className={`${popup} w-[300px] p-3`}>
          <div className="mb-2 flex items-center gap-1">
            {jump(-12, ChevronsLeft, "Previous year")}
            {jump(-1, ChevronLeft, "Previous month")}
            <p className="flex-1 text-center text-[13px] font-bold text-[#173e70]" aria-live="polite">{format(first, { month: "long", year: "numeric" })}</p>
            {jump(1, ChevronRight, "Next month")}
            {jump(12, ChevronsRight, "Next year")}
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[#8a949c]" aria-hidden="true">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <span key={d} className="py-1">{d}</span>)}
          </div>
          <div ref={grid} className="grid grid-cols-7 gap-0.5" onKeyDown={onGridKey}>
            {days.map((iso) => (
              <button
                key={iso}
                type="button"
                data-day={iso}
                tabIndex={iso === cursor ? 0 : -1}
                aria-pressed={iso === value}
                aria-label={format(iso, { day: "numeric", month: "long", year: "numeric" })}
                className={`adm-day ${iso.slice(0, 7) === first.slice(0, 7) ? "" : "adm-day-outside"} ${iso === today() ? "adm-day-today" : ""}`}
                onClick={() => pick(iso)}
              >
                {Number(iso.slice(8))}
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between border-t border-[#e3e9ee] pt-2">
            <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={() => pick("")}>Clear</button>
            <button type="button" className="adm-btn adm-btn-primary adm-btn-small" onClick={() => pick(today())}>Today</button>
          </div>
        </div>
      )}
    </div>
  );
}
