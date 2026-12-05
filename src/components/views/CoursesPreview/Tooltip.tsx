import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

const EDGE = 8;
const GAP = 6;

const Bubble = ({
  id,
  anchor,
  text,
}: {
  id: string;
  anchor: HTMLElement;
  text: React.ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const above = a.top - h - GAP >= EDGE;
    const top = above ? a.top - h - GAP : a.bottom + GAP;
    const left = Math.min(
      Math.max(EDGE, a.left + a.width / 2 - w / 2),
      window.innerWidth - w - EDGE
    );
    setPos({ top, left });
  }, [anchor, text]);
  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="cp-tip"
      style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden" }}
    >
      {text}
    </div>,
    document.body
  );
};

const Tooltip = ({
  text,
  focusable = true,
  contents = false,
  children,
}: {
  text?: React.ReactNode;
  focusable?: boolean;
  contents?: boolean;
  children: React.ReactNode;
}) => {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);
  const visible = shown && !!text;
  useEffect(() => {
    if (!visible) return undefined;
    const hide = () => setShown(false);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("pointerdown", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("pointerdown", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, [visible]);
  const anchor =
    ref.current && contents
      ? (ref.current.firstElementChild as HTMLElement | null)
      : ref.current;
  return (
    <>
      <span
        ref={ref}
        style={contents ? { display: "contents" } : undefined}
        tabIndex={text && focusable && !contents ? 0 : undefined}
        aria-describedby={visible ? id : undefined}
        onMouseEnter={() => setShown(true)}
        onMouseLeave={() => setShown(false)}
        onFocus={() => setShown(true)}
        onBlur={() => setShown(false)}
        onKeyDown={(e) => e.key === "Escape" && setShown(false)}
      >
        {children}
      </span>
      {visible && anchor && anchor.isConnected && text && (
        <Bubble id={id} anchor={anchor} text={text} />
      )}
    </>
  );
};

export default Tooltip;
