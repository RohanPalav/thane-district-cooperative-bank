import { useRef } from "react";

/** One small box for each digit. Typing moves on, Backspace moves back, and a pasted code fills every box. */
export default function OtpInput({ label, value, onChange, length = 6, error, autoFocus = false }) {
  const boxes = useRef([]);
  // Fast typing and autofill can deliver several digits before the page redraws, so the newest code is kept here.
  const latest = useRef(value);
  latest.current = value;
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");
  const current = () => Array.from({ length }, (_, i) => latest.current[i] ?? "");
  const commit = (next) => {
    latest.current = next.join("");
    onChange(latest.current);
  };

  const focus = (i) => {
    const box = boxes.current[Math.max(0, Math.min(length - 1, i))];
    box?.focus();
    box?.select();
  };

  const fill = (start, text) => {
    const clean = text.replace(/\D/g, "");
    if (!clean) return;
    const next = current();
    let i = start;
    for (const char of clean) {
      if (i >= length) break;
      next[i++] = char;
    }
    commit(next);
    focus(i);
  };

  const onKeyDown = (e, i) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = current();
      if (next[i]) next[i] = "";
      else if (i > 0) {
        next[i - 1] = "";
        focus(i - 1);
      }
      commit(next);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focus(i + 1);
    }
  };

  return (
    <div role="group" aria-label={label}>
      <span className="adm-label">{label}</span>
      <div className="adm-otp">
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => (boxes.current[i] = el)}
            className="adm-input adm-otp-box"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoFocus={autoFocus && i === 0}
            aria-label={`Digit ${i + 1} of ${length}`}
            aria-invalid={!!error}
            value={digit}
            onChange={(e) => {
              // One typed digit replaces this box. A longer value is a whole code from autofill or a fast typist.
              const typed = e.target.value;
              fill(i, typed.length > 2 ? typed : typed.slice(-1));
            }}
            onKeyDown={(e) => onKeyDown(e, i)}
            onPaste={(e) => {
              e.preventDefault();
              fill(i, e.clipboardData.getData("text"));
            }}
            onFocus={(e) => e.target.select()}
          />
        ))}
      </div>
      {error && <p className="adm-error">{error}</p>}
    </div>
  );
}
