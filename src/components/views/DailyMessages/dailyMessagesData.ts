import { useEffect, useState } from "react";
import dayjs from "dayjs";

export type Audience = "students" | "faculty" | "staff";

export type DailyMessageEvent = {
  start: string;
  end: string;
  allDay: boolean;
  timeFormatted: string;
  venue: string;
  room: string;
};

export type DailyMessage = {
  id: number;
  type: string;
  title: string;
  summary: string;
  body: string;
  url: string;
  moreUrl: string;
  ticketUrl: string;
  imageUrl: string;
  audiences: Audience[];
  runDates: string[];
  author: { name: string; email: string; department: string };
  departments: { slug: string; name: string }[];
  organizations: string;
  event: DailyMessageEvent | null;
};

export type DailyMessagesDay = {
  date: string;
  updateTime: string;
  categories: { name: string; messages: DailyMessage[] }[];
};

// null = no file for that day
export type DayResult = DailyMessagesDay | null;

const cache = new Map<string, Promise<DayResult>>();

export const fetchDay = (date: string): Promise<DayResult> => {
  let p = cache.get(date);
  if (!p) {
    p = fetch(`/mobile/daily_messages/${date}.json`).then((res) => {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<DailyMessagesDay>;
    });
    p.catch(() => cache.delete(date));
    cache.set(date, p);
  }
  return p;
};

export const weekOf = (date: string): string[] => {
  const d = dayjs(date);
  // Monday-first week
  const monday = d.subtract((d.day() + 6) % 7, "day");
  return Array.from({ length: 7 }, (_, i) =>
    monday.add(i, "day").format("YYYY-MM-DD")
  );
};

export const todayISO = () => dayjs().format("YYYY-MM-DD");

export const useWeek = (dates: string[]) => {
  const key = dates.join(",");
  const [days, setDays] = useState<Record<string, DayResult>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const today = todayISO();
    const wanted = dates.filter((d) => d <= today);
    setError(null);
    // one batched update so the strip and list settle together
    Promise.allSettled(wanted.map(fetchDay)).then((results) => {
      if (!live) return;
      const next: Record<string, DayResult> = {};
      let failed = false;
      results.forEach((r, i) => {
        if (r.status === "fulfilled") next[wanted[i]] = r.value;
        else failed = true;
      });
      dates
        .filter((d) => d > today)
        .forEach((d) => {
          next[d] = null;
        });
      setDays(next);
      if (failed) setError("Some days couldn't be loaded.");
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loaded = dates.every((d) => d in days);
  return { days, loaded, error };
};

export type Filters = {
  query: string;
  audience: Audience | "all";
  kind: "all" | "events" | "announcements";
  category: string | null;
};

export const matches = (m: DailyMessage, f: Omit<Filters, "category">) => {
  if (f.audience !== "all" && !m.audiences.includes(f.audience)) return false;
  if (f.kind === "events" && !m.event) return false;
  if (f.kind === "announcements" && m.event) return false;
  const q = f.query.trim().toLowerCase();
  if (!q) return true;
  return [
    m.title,
    m.summary,
    m.body,
    m.author.name,
    m.author.department,
    m.organizations,
    m.event?.venue ?? "",
    ...m.departments.map((d) => d.name),
  ].some((s) => s.toLowerCase().includes(q));
};

// wso-go user types: student, alum, professor, staff, unknown
export const defaultAudience = (type?: string): Filters["audience"] => {
  if (type === "student") return "students";
  if (type === "professor") return "faculty";
  if (type === "staff") return "staff";
  return "all";
};
