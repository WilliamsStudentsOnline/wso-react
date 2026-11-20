import React, { useEffect, useId, useRef } from "react";
import ReactDOM from "react-dom";
import { MdClose } from "react-icons/md";
import { pageScroller } from "./courseUtils";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const Dialog = ({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const scrollEl = pageScroller();
    const previousScrollOverflow = scrollEl.style.overflow;
    document.body.style.overflow = "hidden";
    scrollEl.style.overflow = "hidden";
    cardRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      scrollEl.style.overflow = previousScrollOverflow;
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !cardRef.current) return;
      const items = Array.from(
        cardRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
      );
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === cardRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return ReactDOM.createPortal(
    <div className="courses-preview cp-dialog-root">
      <div className="cp-body cp-dialog-body">
        <div
          className="cp-dialog-backdrop"
          aria-hidden="true"
          onClick={onClose}
        />
        <div className="cp-dialog-wrap">
          <div
            ref={cardRef}
            className="cp-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <div className="cp-dialog-head">
              <div className="cp-dialog-title">
                <span id={titleId} className="cp-dialog-name">
                  {title}
                </span>
                {subtitle && <span className="cp-dialog-sub">{subtitle}</span>}
              </div>
              <button
                type="button"
                className="cp-dialog-close"
                onClick={onClose}
                aria-label="Close"
              >
                <MdClose size={18} />
              </button>
            </div>
            <div className="cp-dialog-content">{children}</div>
            {footer && <div className="cp-dialog-footer">{footer}</div>}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default Dialog;
