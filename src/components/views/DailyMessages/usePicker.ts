import { useRef, useState } from "react";

// ignore the click right after an outside-mousedown close
export const usePicker = () => {
  const [open, setOpen] = useState(false);
  const closedAt = useRef(0);
  const close = () => {
    closedAt.current = Date.now();
    setOpen(false);
  };
  const toggle = () => {
    if (Date.now() - closedAt.current < 300) return;
    setOpen((o) => !o);
  };
  return { open, toggle, close };
};
