import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Shared behaviour of the dropdown and calendar panels: where to open and when to close. */
export function usePopup(width, height) {
  const root = useRef(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ up: false, right: false });

  useLayoutEffect(() => {
    if (!open) return;
    const box = root.current.getBoundingClientRect();
    setPlace({
      up: window.innerHeight - box.bottom < height && box.top > height,
      right: box.left + Math.max(width, box.width) > window.innerWidth - 8,
    });
  }, [open, width, height]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !root.current.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const onBlur = (e) => {
    if (e.relatedTarget && !root.current.contains(e.relatedTarget)) setOpen(false);
  };
  const className = `adm-pop ${place.up ? "bottom-full mb-1.5" : "top-full mt-1.5"} ${place.right ? "right-0" : "left-0"}`;
  return { root, open, setOpen, onBlur, className };
}
