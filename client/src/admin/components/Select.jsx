import { Children, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { usePopup } from "./usePopup";

/**
 * Dropdown in the panel's own style. Takes <option> children and calls onChange like a native
 * select, with the same keys: arrows, Home, End, Enter, Escape and typing the first letters.
 */
export default function Select({ value, onChange, children, className = "w-full", ...props }) {
  const listId = useId();
  const button = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const [active, setActive] = useState(0);
  const { root, open, setOpen, onBlur, className: popup } = usePopup(220, 300);

  const options = Children.toArray(children).map((option) => {
    const text = Children.toArray(option.props.children).join("");
    return { value: String(option.props.value ?? text), label: text };
  });
  const selected = options.findIndex((o) => o.value === String(value));

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = () => {
    setActive(Math.max(selected, 0));
    setOpen(true);
  };
  const choose = (index) => {
    setOpen(false);
    if (options[index] && index !== selected) onChange({ target: { value: options[index].value } });
  };
  const move = (index) => setActive(Math.min(Math.max(index, 0), options.length - 1));

  const onKeyDown = (e) => {
    const letter = e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key) || letter) {
        e.preventDefault();
        show();
      }
      if (!letter) return;
    }
    if (letter) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at > 700 ? "" : typed.current.text) + e.key.toLowerCase(), at: now };
      const found = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (found >= 0) setActive(found);
      return;
    }
    const keys = { ArrowDown: () => move(active + 1), ArrowUp: () => move(active - 1), Home: () => move(0), End: () => move(options.length - 1), Enter: () => choose(active), " ": () => choose(active), Escape: () => setOpen(false) };
    if (keys[e.key]) {
      // Also stops Escape from closing a dialog around the dropdown.
      e.preventDefault();
      e.stopPropagation();
      keys[e.key]();
    } else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={root} onBlur={onBlur}>
      <button
        {...props}
        ref={button}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className="adm-input adm-trigger"
        onClick={() => { button.current.focus(); if (open) setOpen(false); else show(); }}
        onKeyDown={onKeyDown}
      >
        <span className="truncate">{options[selected]?.label ?? "Choose…"}</span>
        <ChevronDown size={17} className={`adm-chevron ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul ref={list} id={listId} role="listbox" className={`${popup} max-h-72 w-max min-w-full max-w-[min(360px,90vw)] overflow-y-auto p-1.5`} onMouseDown={(e) => e.preventDefault()}>
          {options.map((o, i) => (
            <li key={o.value} id={`${listId}-${i}`} role="option" aria-selected={i === selected} data-active={i === active} className="adm-option" onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>
              <span>{o.label}</span>
              {i === selected && <Check size={15} className="shrink-0" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
