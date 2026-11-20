import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type RowMenuItem = {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
};

const GAP = 4;

const RowMenu = ({ label, items }: { label: string; items: RowMenuItem[] }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open || !button.current || !popup.current) {
      setPos(null);
      return;
    }
    const b = button.current.getBoundingClientRect();
    const h = popup.current.offsetHeight;
    const right = window.innerWidth - b.right;
    const below = b.bottom + GAP + h <= window.innerHeight;
    setPos(
      below
        ? { top: b.bottom + GAP, right }
        : { bottom: window.innerHeight - b.top + GAP, right }
    );
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const onDown = (ev: PointerEvent) => {
      const t = ev.target as Node;
      if (button.current?.contains(t) || popup.current?.contains(t)) return;
      close();
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      close();
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const host =
    (button.current && button.current.closest(".cp-body")) || document.body;

  return (
    <span className="cp-tr-menu">
      <button
        ref={button}
        type="button"
        className="cp-tr-more"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        ⋯
      </button>
      {open &&
        createPortal(
          <span
            ref={popup}
            className="cp-tr-popup"
            style={pos || { top: 0, right: 0, visibility: "hidden" }}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                className="cp-tr-item"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            ))}
          </span>,
          host
        )}
    </span>
  );
};

export default RowMenu;
