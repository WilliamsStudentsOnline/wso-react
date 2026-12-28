import { MyCourse } from "./MyCourses";
import { firstCode, normalizeDays, strmLabel } from "./courseUtils";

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

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const isoDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (t: string) => t.padStart(5, "0");

export type TermDates = {
  startDate?: string;
  endDate?: string;
  skipDates?: Array<string>;
};

export const hasTermDates = (term?: TermDates) =>
  !!(term && term.startDate && term.endDate);

const localDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export type Meeting = {
  uid: string;
  summary: string;
  location?: string;
  description?: string;
  days?: string;
  start?: string;
  end?: string;
};

export const meetingEvents = (meetings: Meeting[], term?: TermDates) => {
  if (!term || !term.startDate || !term.endDate) return [];
  const first = localDate(term.startDate);
  const [ey, em, ed] = term.endDate.split("-").map(Number);
  // UNTIL must be UTC when DTSTART has a TZID
  const last = new Date(Date.UTC(ey, em - 1, ed + 1, 4, 59, 59));
  const until = `${last.getUTCFullYear()}${pad(last.getUTCMonth() + 1)}${pad(
    last.getUTCDate()
  )}T${pad(last.getUTCHours())}${pad(last.getUTCMinutes())}${pad(
    last.getUTCSeconds()
  )}Z`;
  const skips = (term.skipDates || []).map(localDate);
  const events: ScheduleEvent[] = [];
  meetings.forEach((m) => {
    const days = normalizeDays(m.days)
      .split("")
      .filter((d) => BYDAY[d]);
    if (!days.length || !m.start || !m.end) return;
    const date = new Date(first);
    while (!days.some((d) => JS_DAY[d] === date.getDay())) {
      date.setDate(date.getDate() + 1);
    }
    const start = hhmm(m.start);
    const skipped = skips
      .filter((d) => days.some((day) => JS_DAY[day] === d.getDay()))
      .map((d) => `${ymd(d)}T${start.replace(":", "")}00`);
    events.push({
      uid: m.uid,
      summary: m.summary,
      location: m.location,
      description: m.description,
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
  });
  return events;
};

const courseMeetings = (entries: MyCourse[], strm: number): Meeting[] =>
  entries.flatMap((e) =>
    (e.sections || []).flatMap((s) =>
      (s.meetings || []).map((m, i) => ({
        uid: `${strm}-${s.classNbr}-${i}`,
        summary: `${s.code || firstCode(e)} ${s.component || ""}`.trim(),
        location: m.facility || undefined,
        description: e.title || undefined,
        days: m.days,
        start: m.start,
        end: m.end,
      }))
    )
  );

export const scheduleEvents = (
  entries: MyCourse[],
  strm: number,
  term?: TermDates
) => meetingEvents(courseMeetings(entries, strm), term);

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

const downloadICS = (events: ScheduleEvent[], strm: number) => {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//WSO//Factrak//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  events.forEach((ev) => {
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

const insertGoogleEvents = async (events: ScheduleEvent[]) => {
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

export const exportICS = (
  entries: MyCourse[],
  strm: number,
  term?: TermDates
) => downloadICS(scheduleEvents(entries, strm, term), strm);

export const exportMeetingsICS = (
  meetings: Meeting[],
  strm: number,
  term?: TermDates
) => downloadICS(meetingEvents(meetings, term), strm);

export const exportGoogleCalendar = (
  entries: MyCourse[],
  strm: number,
  term?: TermDates
) => insertGoogleEvents(scheduleEvents(entries, strm, term));

export const exportMeetingsGoogleCalendar = (
  meetings: Meeting[],
  term?: TermDates
) => insertGoogleEvents(meetingEvents(meetings, term));

export const exportPNG = (node: HTMLElement, strm: number) => {
  const bg = getComputedStyle(document.body).backgroundColor;
  return import("dom-to-image")
    .then((mod) =>
      mod.default.toPng(node, { bgcolor: bg, style: { margin: "0" } })
    )
    .then((url: string) => download(url, `${fileBase(strm)}.png`));
};
