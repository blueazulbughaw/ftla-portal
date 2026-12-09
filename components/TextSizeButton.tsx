"use client";

import { useEffect, useRef, useState } from "react";
import TextSizeChoice from "./TextSizeChoice";

/** The "Text size" button in the header, on every page: opens the size choices right there. */
export default function TextSizeButton({ current }: { current: string }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState(current);
  const box = useRef<HTMLDivElement>(null);

  // Close on a tap outside, or on Escape.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="text-size-menu" ref={box}>
      <button
        type="button"
        className="text-size-btn"
        aria-expanded={open}
        aria-haspopup="true"
        title="Make the words bigger or smaller"
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true" className="text-size-icon">
          A<b>A</b>
        </span>
        <span className="text-size-word">Text size</span>
      </button>
      {open && (
        <div className="text-size-pop" role="dialog" aria-label="Text size">
          <p className="text-size-pop-title">Choose a text size</p>
          <TextSizeChoice current={size} onPick={setSize} />
          <p className="muted small">Saved on this device. You can change it again anytime.</p>
          <button type="button" className="btn" onClick={() => setOpen(false)}>
            Done
          </button>
        </div>
      )}
    </div>
  );
}
