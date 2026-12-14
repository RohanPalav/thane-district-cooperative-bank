import { useState } from "react";

const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Groups a daily series into weeks when there are too many days for readable columns. */
function bucket(series) {
  if (series.length <= 31) return series.map((d) => ({ label: shortDate(d.date), count: d.count }));
  const weeks = [];
  for (let end = series.length; end > 0; end -= 7) {
    const days = series.slice(Math.max(0, end - 7), end);
    weeks.unshift({ label: `${shortDate(days[0].date)} – ${shortDate(days.at(-1).date)}`, count: days.reduce((n, d) => n + d.count, 0) });
  }
  return weeks;
}

function DataTable({ rows, head }) {
  return (
    <details className="mt-3 text-[12px]">
      <summary className="cursor-pointer font-semibold text-[#25845d]">Show as table</summary>
      <div className="mt-2 max-h-56 overflow-auto">
        <table className="adm-table">
          <thead><tr><th>{head}</th><th>Count</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td><td>{r.count}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

export function TrendChart({ series, unit }) {
  const data = bucket(series);
  const [active, setActive] = useState(null);
  const total = data.reduce((n, d) => n + d.count, 0);
  const max = Math.max(4, ...data.map((d) => d.count));
  const top = Math.ceil(max / 4) * 4;
  const W = 600, H = 180, L = 30, B = 22;
  const step = (W - L) / data.length;
  const width = Math.min(24, Math.max(3, step - 4));
  const y = (v) => 8 + (H - B - 8) * (1 - v / top);
  const shown = active === null ? null : data[active];

  return (
    <div>
      <p className="mb-2 min-h-5 text-[13px] text-[#5f6b73]" aria-live="polite">
        {shown ? <><strong className="text-[#173e70]">{shown.count}</strong> {unit} · {shown.label}</> : <><strong className="text-[#173e70]">{total}</strong> {unit} in this period</>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${total} ${unit} in this period`} onMouseLeave={() => setActive(null)}>
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#aab7c4" : "#e8edf1"} />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#5f6b73">{v}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + i * step + (step - width) / 2;
          const h = y(0) - y(d.count);
          const r = Math.min(4, width / 2, h);
          return (
            <g key={d.label}>
              <rect className="adm-bar-hit" x={L + i * step} y={0} width={step} height={H - B} fill="transparent" tabIndex={0} aria-label={`${d.label}: ${d.count}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} />
              <path className="adm-bar" style={{ pointerEvents: "none" }} d={h > 0 ? `M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` : ""} />
            </g>
          );
        })}
        <text x={L} y={H - 5} fontSize="11" fill="#5f6b73">{data[0]?.label.split(" – ")[0]}</text>
        <text x={W} y={H - 5} fontSize="11" fill="#5f6b73" textAnchor="end">{data.at(-1)?.label.split(" – ").at(-1)}</text>
      </svg>
      <DataTable rows={data} head="Period" />
    </div>
  );
}

export function BarList({ items }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label} title={`${item.label}: ${item.count}`} className="grid grid-cols-[minmax(110px,40%)_1fr_36px] items-center gap-3 text-[12px]">
          <span className="truncate text-[#4d5a66]">{item.label}</span>
          <span className="h-3"><span className="block h-full rounded-r bg-[#25845d]" style={{ width: `${(item.count / max) * 100}%` }} /></span>
          <span className="text-right font-semibold text-[#173e70]">{item.count}</span>
        </li>
      ))}
    </ul>
  );
}
