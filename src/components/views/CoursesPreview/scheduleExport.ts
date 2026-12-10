import { MyCourse } from "./MyCourses";
import { firstCode, normalizeDays, strmLabel } from "./courseUtils";

// approximate, like the old scheduler's DATES; no term dates in the API
const TERM_DATES: Record<number, { start: string; end: string }> = {
  1: { start: "0907", end: "1208" },
  2: { start: "0103", end: "0126" },
  3: { start: "0131", end: "0510" },
};

const GOOGLE_CLIENT_ID =
  "840222567498-3r8poopq81offvj6rep41jhjvgbtom4u.apps.googleusercontent.com";
const TZ = "America/New_York";

const BYDAY: Record<string, string> = {
  M: "MO",
  T: "TU",
  W: "WE",
  R: "TH",
  F: "FR",
  S: "SA",
  U: "SU",
};
const JS_DAY: Record<string, number> = {
  U: 0,
  M: 1,
  T: 2,
  W: 3,
  R: 4,
  F: 5,
  S: 6,
};

type ScheduleEvent = {
  uid: string;
  summary: string;
  location?: string;
  description?: string;
  date: Date;
  start: string;
  end: string;
  rrule: string;
  exdate?: string;
};

const termYear = (strm: number) => {
  const yy = 2000 + (Math.floor(strm / 10) % 100);
  return strm % 10 === 1 ? yy - 1 : yy;
};

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const isoDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (t: string) => t.padStart(5, "0");

// YYYY-MM-DD from /courses/terms when the catalog job found them
export type TermDates = {
  startDate?: string;
  endDate?: string;
  skipDates?: string[];
};

const ymdParts = (iso: string) => iso.split("-").map(Number);

const termRange = (strm: number, term?: TermDates) => {
  if (term && term.startDate && term.endDate) {
    return { start: ymdParts(term.startDate), end: ymdParts(term.endDate) };
  }
  const dates = TERM_DATES[strm % 10];
  const year = termYear(strm);
  const md = (s: string) => [Number(s.slice(0, 2)), Number(s.slice(2))];
  return {
    start: [year, ...md(dates.start)],
    end: [year, ...md(dates.end)],
  };
};

export const scheduleEvents = (
  entries: MyCourse[],
  strm: number,
  term?: TermDates
) => {
  const { start, end } = termRange(strm, term);
  const first = new Date(start[0], start[1] - 1, start[2]);
  // 23:59 Eastern on the last day, in UTC as RFC 5545 requires with TZID
  const last = new Date(Date.UTC(end[0], end[1] - 1, end[2] + 1, 4, 59, 59));
  const until = `${last.getUTCFullYear()}${pad(last.getUTCMonth() + 1)}${pad(
    last.getUTCDate()
  )}T${pad(last.getUTCHours())}${pad(last.getUTCMinutes())}${pad(
    last.getUTCSeconds()
  )}Z`;
  const skips =
    term && term.startDate && term.endDate
      ? (term.skipDates || []).map((iso) => {
          const [y, mo, d] = ymdParts(iso);
          return new Date(y, mo - 1, d);
        })
      : [];
  const events: ScheduleEvent[] = [];
  entries.forEach((e) =>
    (e.sections || []).forEach((s) =>
      (s.meetings || []).forEach((m, i) => {
        const days = normalizeDays(m.days)
          .split("")
          .filter((d) => BYDAY[d]);
        if (!days.length || !m.start || !m.end) return;
        // first date on or after term start that falls on a meeting day
        const date = new Date(first);
        while (!days.some((d) => JS_DAY[d] === date.getDay())) {
          date.setDate(date.getDate() + 1);
        }
        const start = hhmm(m.start);
        const skipped = skips
          .filter((d) => days.some((day) => JS_DAY[day] === d.getDay()))
          .map((d) => `${ymd(d)}T${start.replace(":", "")}00`);
        events.push({
          uid: `${strm}-${s.classNbr}-${i}`,
          summary: `${s.code || firstCode(e)} ${s.component || ""}`.trim(),
          location: m.facility || undefined,
          description: e.title || undefined,
          date,
          start,
          end: hhmm(m.end),
          rrule: `RRULE:FREQ=WEEKLY;UNTIL=${until};BYDAY=${days
            .map((d) => BYDAY[d])
            .join(",")}`,
          exdate: skipped.length
            ? `EXDATE;TZID=${TZ}:${skipped.join(",")}`
            : undefined,
        });
      })
    )
  );
  return events;
};

const escapeText = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");

const download = (href: string, name: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

const fileBase = (strm: number) =>
  `WSO ${strmLabel(strm)}`.replace(/\s+/g, "_");

export const exportICS = (
  entries: MyCourse[],
  strm: number,
  term?: TermDates
) => {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//WSO//Factrak//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  scheduleEvents(entries, strm, term).forEach((ev) => {
    const time = (t: string) => `${ymd(ev.date)}T${t.replace(":", "")}00`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.uid}@wso.williams.edu`,
      `DTSTAMP:${ymd(new Date())}T000000Z`,
      `SUMMARY:${escapeText(ev.summary)}`,
      `DTSTART;TZID=${TZ}:${time(ev.start)}`,
      `DTEND;TZID=${TZ}:${time(ev.end)}`,
      ev.rrule,
      ...(ev.exdate ? [ev.exdate] : []),
      ...(ev.location ? [`LOCATION:${escapeText(ev.location)}`] : []),
      ...(ev.description ? [`DESCRIPTION:${escapeText(ev.description)}`] : []),
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  download(
    `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`,
    `${fileBase(strm)}.ics`
  );
};

type TokenResponse = { access_token?: string; error?: string };
type GoogleOAuth = {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (r: TokenResponse) => void;
        error_callback?: (e: { type?: string }) => void;
      }) => { requestAccessToken: () => void };
    };
  };
};

let gisLoad: Promise<GoogleOAuth> | null = null;
const loadGoogleIdentity = () => {
  if (!gisLoad) {
    gisLoad = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () =>
        resolve((window as unknown as { google: GoogleOAuth }).google);
      script.onerror = () => {
        gisLoad = null;
        reject(new Error("Couldn't load Google sign-in"));
      };
      document.head.appendChild(script);
    });
  }
  return gisLoad;
};

const googleToken = () =>
  loadGoogleIdentity().then(
    (google) =>
      new Promise<string>((resolve, reject) =>
        google.accounts.oauth2
          .initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: "https://www.googleapis.com/auth/calendar.events",
            callback: (r) =>
              r.access_token
                ? resolve(r.access_token)
                : reject(new Error(r.error || "Google sign-in failed")),
            error_callback: (e) =>
              reject(
                new Error(
                  e.type === "popup_failed_to_open"
                    ? "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again."
                    : "Google sign-in was closed before it finished."
                )
              ),
          })
          .requestAccessToken()
      )
  );

// resolves to the number of events added
export const exportGoogleCalendar = async (
  entries: MyCourse[],
  strm: number,
  term?: TermDates
) => {
  const events = scheduleEvents(entries, strm, term);
  if (!events.length) return 0;
  const token = await googleToken();
  const results = await Promise.all(
    events.map((ev) =>
      fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: ev.summary,
          location: ev.location,
          description: ev.description,
          start: {
            dateTime: `${isoDate(ev.date)}T${ev.start}:00`,
            timeZone: TZ,
          },
          end: { dateTime: `${isoDate(ev.date)}T${ev.end}:00`, timeZone: TZ },
          recurrence: ev.exdate ? [ev.rrule, ev.exdate] : [ev.rrule],
        }),
      }).then((res) => res.ok)
    )
  );
  const added = results.filter(Boolean).length;
  if (added < events.length) {
    throw new Error(
      `Added ${added} of ${events.length} classes to Google Calendar`
    );
  }
  return added;
};

export const exportPNG = (node: HTMLElement, strm: number) => {
  const bg = getComputedStyle(document.body).backgroundColor;
  return import("dom-to-image")
    .then((mod) =>
      mod.default.toPng(node, { bgcolor: bg, style: { margin: "0" } })
    )
    .then((url: string) => download(url, `${fileBase(strm)}.png`));
};
