import { MyCourse } from "./MyCourses";
import { firstCode, normalizeDays, strmLabel } from "./courseUtils";

// approximate, like the old scheduler's DATES; no term dates in the API
const TERM_DATES: Record<number, { start: string; end: string }> = {
  1: { start: "0907", end: "1208" },
  2: { start: "0103", end: "0126" },
  3: { start: "0131", end: "0510" },
};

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

const termYear = (strm: number) => {
  const yy = 2000 + (Math.floor(strm / 10) % 100);
  return strm % 10 === 1 ? yy - 1 : yy;
};

const ymd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate()
  ).padStart(2, "0")}`;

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

export const exportICS = (entries: MyCourse[], strm: number) => {
  const dates = TERM_DATES[strm % 10];
  const year = termYear(strm);
  const first = new Date(
    year,
    Number(dates.start.slice(0, 2)) - 1,
    Number(dates.start.slice(2))
  );
  const until = `${year}${dates.end}T235959`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//WSO//Factrak//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  entries.forEach((e) =>
    (e.sections || []).forEach((s) =>
      (s.meetings || []).forEach((m, i) => {
        const days = normalizeDays(m.days)
          .split("")
          .filter((d) => BYDAY[d]);
        if (!days.length || !m.start || !m.end) return;
        // first date on or after term start that falls on a meeting day
        const day = new Date(first);
        while (!days.some((d) => JS_DAY[d] === day.getDay())) {
          day.setDate(day.getDate() + 1);
        }
        const hm = (t: string) => t.replace(":", "").padStart(4, "0");
        const code = s.code || firstCode(e);
        lines.push(
          "BEGIN:VEVENT",
          `UID:${strm}-${s.classNbr}-${i}@wso.williams.edu`,
          `DTSTAMP:${ymd(new Date())}T000000Z`,
          `SUMMARY:${escapeText(`${code} ${s.component || ""}`.trim())}`,
          `DTSTART;TZID=America/New_York:${ymd(day)}T${hm(m.start)}00`,
          `DTEND;TZID=America/New_York:${ymd(day)}T${hm(m.end)}00`,
          `RRULE:FREQ=WEEKLY;UNTIL=${until};BYDAY=${days
            .map((d) => BYDAY[d])
            .join(",")}`,
          ...(m.facility ? [`LOCATION:${escapeText(m.facility)}`] : []),
          ...(e.title ? [`DESCRIPTION:${escapeText(e.title)}`] : []),
          "END:VEVENT"
        );
      })
    )
  );
  lines.push("END:VCALENDAR");
  download(
    `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`,
    `${fileBase(strm)}.ics`
  );
};

export const exportPNG = (node: HTMLElement, strm: number) => {
  const bg = getComputedStyle(document.body).backgroundColor;
  return import("dom-to-image")
    .then((mod) =>
      mod.default.toPng(node, { bgcolor: bg, style: { margin: "0" } })
    )
    .then((url: string) => download(url, `${fileBase(strm)}.png`));
};
