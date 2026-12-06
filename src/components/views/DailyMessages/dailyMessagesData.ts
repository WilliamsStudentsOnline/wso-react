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
  bodyHtml: string;
  url: string;
  moreUrl: string;
  ticketUrl: string;
  imageUrl: string;
  audiences: Audience[];
  runDates: string[];
  author: { name: string; email: string; department: string };
  departments: { slug: string; name: string }[];
  organizations: string;
  category?: string;
  event: DailyMessageEvent | null;
};

export type DailyMessagesDay = {
  date: string;
  updateTime: string;
  categories: { name: string; messages: DailyMessage[] }[];
};

// null = no file for that day
export type DayResult = DailyMessagesDay | null;

export type EventsDay = {
  date: string;
  updateTime: string;
  events: DailyMessage[];
};

const OTHER_EVENTS = "Other events";

const cache = new Map<string, Promise<DayResult>>();
const eventsCache = new Map<string, Promise<EventsDay | null>>();

export const fetchEvents = (date: string): Promise<EventsDay | null> => {
  let p = eventsCache.get(date);
  if (!p) {
    p = fetch(`/mobile/events/${date}.json`).then((res) => {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<EventsDay>;
    });
    p.catch(() => eventsCache.delete(date));
    eventsCache.set(date, p);
  }
  return p;
};

// daily message copy wins over the events feed copy
export const foldEvents = (
  day: DayResult,
  events: EventsDay | null
): DayResult => {
  if (!events || events.events.length === 0) return day;
  const seen = new Set(
    (day?.categories ?? []).flatMap((c) => c.messages.map((m) => m.id))
  );
  const categories = (day?.categories ?? []).map((c) => ({
    name: c.name,
    messages: [...c.messages],
  }));
  const extras = events.events
    .filter((e) => !seen.has(e.id))
    .sort((a, b) => (a.event?.start ?? "").localeCompare(b.event?.start ?? ""));
  extras.forEach((e) => {
    const name = e.category || OTHER_EVENTS;
    let group = categories.find((c) => c.name === name);
    if (!group) {
      group = { name, messages: [] };
      categories.push(group);
    }
    group.messages.push(e);
  });
  const other = categories.findIndex((c) => c.name === OTHER_EVENTS);
  if (other >= 0) categories.push(...categories.splice(other, 1));
  return {
    date: day?.date ?? events.date,
    updateTime: day?.updateTime ?? events.updateTime,
    categories,
  };
};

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

const fetchFolded = (date: string): Promise<DayResult> =>
  Promise.all([fetchDay(date), fetchEvents(date).catch(() => null)]).then(
    ([day, events]) => foldEvents(day, events)
  );

export const weekOf = (date: string): string[] => {
  const d = dayjs(date);
  // monday start
  const monday = d.subtract((d.day() + 6) % 7, "day");
  return Array.from({ length: 7 }, (_, i) =>
    monday.add(i, "day").format("YYYY-MM-DD")
  );
};

export const todayISO = () => dayjs().format("YYYY-MM-DD");
// events-update writes 60 days ahead
export const lastISO = () => dayjs().add(60, "day").format("YYYY-MM-DD");

export const useWeek = (dates: string[]) => {
  const key = dates.join(",");
  const [days, setDays] = useState<Record<string, DayResult>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const last = lastISO();
    const wanted = dates.filter((d) => d <= last);
    setError(null);
    Promise.allSettled(wanted.map(fetchFolded)).then((results) => {
      if (!live) return;
      const next: Record<string, DayResult> = {};
      let failed = false;
      results.forEach((r, i) => {
        if (r.status === "fulfilled") next[wanted[i]] = r.value;
        else failed = true;
      });
      dates
        .filter((d) => d > last)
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
