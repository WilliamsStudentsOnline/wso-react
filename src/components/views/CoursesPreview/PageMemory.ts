import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { pageScroller } from "./courseUtils";

type Entry = { scroll?: number; values: Record<string, unknown> };

const memory = new Map<string, Entry>();

const entryFor = (key: string) => {
  let e = memory.get(key);
  if (!e) {
    e = { values: {} };
    memory.set(key, e);
  }
  return e;
};

export const useRemembered = <T>(name: string, initial: T) => {
  const { key } = useLocation();
  const [value, setValue] = useState<T>(() => {
    const saved = entryFor(key).values[name];
    return saved === undefined ? initial : (saved as T);
  });
  useEffect(() => {
    entryFor(key).values[name] = value;
  }, [key, name, value]);
  return [value, setValue] as const;
};

const GIVE_UP_MS = 4000;

export const useScrollMemory = (page: string | number) => {
  const { key } = useLocation();
  const lastPage = useRef<string | number | null>(null);
  useEffect(() => {
    const scroller = pageScroller();
    const entry = entryFor(key);
    const target = entry.scroll || 0;
    const samePage = lastPage.current === page;
    lastPage.current = page;
    let restoring = target > 0;
    const stop = () => {
      restoring = false;
    };
    const attempt = () => {
      if (!restoring) return;
      if (scroller.scrollHeight - scroller.clientHeight >= target) {
        scroller.scrollTop = target;
        restoring = false;
      }
    };
    if (!samePage && !restoring) scroller.scrollTop = 0;
    const observer = new ResizeObserver(attempt);
    Array.from(scroller.children).forEach((c) => observer.observe(c));
    attempt();
    const timer = window.setTimeout(stop, GIVE_UP_MS);
    const track = () => {
      if (!restoring) entry.scroll = scroller.scrollTop;
    };
    scroller.addEventListener("scroll", track, { passive: true });
    scroller.addEventListener("wheel", stop, { passive: true });
    scroller.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      scroller.removeEventListener("scroll", track);
      scroller.removeEventListener("wheel", stop);
      scroller.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [key, page]);
};
