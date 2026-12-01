import React, { useEffect, useRef } from "react";
import WCFMPlayer from "./WCFMPlayer";
import { useWCFM } from "./WCFMProvider";

const WCFMNav = ({
  open,
  onToggle,
  onClose,
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) => {
  const { status } = useWCFM();
  const playing = status === "playing";
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <span className="wcfm-nav" ref={root}>
      <button
        type="button"
        className={`nav-icon-button wcfm-nav-button${open ? " open" : ""}${
          playing ? " playing" : ""
        }`}
        onClick={onToggle}
        aria-label={playing ? "WCFM radio (playing)" : "WCFM radio"}
        aria-expanded={open}
      >
        <i className="material-icons" aria-hidden="true">
          cell_tower
        </i>
        <i className="material-icons nav-user-caret" aria-hidden="true">
          expand_more
        </i>
      </button>
      {open && (
        <div className="wcfm-nav-panel">
          <WCFMPlayer />
        </div>
      )}
    </span>
  );
};

export default WCFMNav;
