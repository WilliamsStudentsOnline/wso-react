import {
  DependencyList,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { loadSession, saveSession } from "./courseUtils";

export const useLiveEffect = (
  effect: (live: () => boolean) => void | (() => void),
  deps: DependencyList
) => {
  useEffect(() => {
    let live = true;
    const cleanup = effect(() => live);
    return () => {
      live = false;
      if (cleanup) cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};

export const useSessionChoice = <T extends string>(
  key: string,
  choices: readonly T[],
  fallback: T
) => {
  const [value, setValue] = useState<T>(() => {
    const saved = loadSession(key) as T | null;
    return saved && choices.includes(saved) ? saved : fallback;
  });
  const choose = (next: T) => {
    setValue(next);
    saveSession(key, next);
  };
  return [value, choose] as const;
};

export const useStickyHeight = (key?: unknown) => {
  const pageRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sticky = stickyRef.current;
    const page = pageRef.current;
    if (!sticky || !page || typeof ResizeObserver === "undefined")
      return undefined;
    const sync = () =>
      page.style.setProperty("--cp-sticky-h", `${sticky.offsetHeight}px`);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(sticky);
    return () => observer.disconnect();
  }, [key]);
  return { pageRef, stickyRef };
};
