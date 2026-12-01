import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { useAppSelector } from "../lib/store";
import { getTokenLevel, getWSO } from "../lib/authSlice";
import { MyCourse, termOf } from "./views/CoursesPreview/MyCourses";
import {
  codes,
  coursesPath,
  MODE_KEY,
  normalizeDays,
  padTime,
  saveSession,
} from "./views/CoursesPreview/courseUtils";

dayjs.extend(customParseFormat);

type TodaySlot = {
  key: string;
  start: string;
  end: string;
  startLabel: string;
  endLabel: string;
  code: string;
  title: string;
  place: string;
};

const DAY_LETTERS = ["", "M", "T", "W", "R", "F"] as const;

const formatTime = (hhmm?: string) => {
  if (!hhmm) return "";
  const parsed = dayjs(padTime(hhmm), "HH:mm");
  return parsed.isValid() ? parsed.format("h:mm A") : hhmm;
};

const buildTodaySlots = (entries: MyCourse[], dayLetter: string) => {
  const slots: TodaySlot[] = [];
  entries.forEach((entry) => {
    (entry.sections || []).forEach((section) => {
      const code = section.code || codes(entry)[0] || "";
      (section.meetings || []).forEach((meeting, idx) => {
        if (!normalizeDays(meeting.days).includes(dayLetter)) return;
        if (!meeting.start) return;
        slots.push({
          key: `${entry.id}-${section.classNbr}-${idx}`,
          start: padTime(meeting.start),
          end: padTime(meeting.end || meeting.start),
          startLabel: formatTime(meeting.start),
          endLabel: formatTime(meeting.end),
          code,
          title: entry.title || "",
          place: meeting.facility || "",
        });
      });
    });
  });
  slots.sort((a, b) => a.start.localeCompare(b.start));
  return slots;
};

const HomepageSchedule = () => {
  const wso = useAppSelector(getWSO);
  const canLoad = useAppSelector(getTokenLevel) >= 3;
  const [strm, setStrm] = useState<number | null>(null);
  const [entries, setEntries] = useState<MyCourse[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!canLoad) return undefined;

    let cancelled = false;
    setLoading(true);
    Promise.all([
      wso.coursesService.listCourseTerms(),
      wso.coursesService.listMyCourses(),
    ])
      .then(([termsRes, myRes]) => {
        if (cancelled) return;
        const current = (termsRes.data || []).find((t) => t.current);
        setStrm(current?.strm ?? null);
        setEntries(myRes.data || []);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      setLoading(false);
    };
  }, [wso, canLoad]);

  const today = new Date();
  // current term over the summer is the coming fall
  const summer = today.getMonth() >= 5 && today.getMonth() <= 7;
  const dayLetter = summer ? "" : DAY_LETTERS[today.getDay()] || "";
  const termCourses = useMemo(
    () =>
      strm === null
        ? []
        : entries.filter((e) => !e.hidden && termOf(e)?.strm === strm),
    [entries, strm]
  );

  const slots = useMemo(
    () => (dayLetter ? buildTodaySlots(termCourses, dayLetter) : []),
    [termCourses, dayLetter]
  );

  const hasCourses = termCourses.length > 0;
  const showOpen = !loading && !hasCourses;

  const emptyMessage = (() => {
    if (loading) return "Loading schedule…";
    if (!hasCourses) return "No courses in your schedule yet.";
    if (!dayLetter) return "No classes today.";
    if (slots.length === 0) return "No classes in your schedule today.";
    return null;
  })();

  return (
    <div className="home-schedule">
      <h3 className="home-schedule-heading">Today</h3>
      {emptyMessage ? (
        <div className="home-schedule-empty">
          <span>{emptyMessage}</span>
          {showOpen ? (
            <>
              {" "}
              <Link
                className="home-schedule-open"
                to={strm ? `${coursesPath}?term=${strm}` : coursesPath}
                onClick={() => saveSession(MODE_KEY, "mine")}
              >
                Open →
              </Link>
            </>
          ) : null}
        </div>
      ) : (
        <div className="home-schedule-list">
          {slots.map((slot) => (
            <div key={slot.key} className="home-schedule-item">
              <div className="home-schedule-time">
                {slot.startLabel}
                {slot.endLabel ? `–${slot.endLabel}` : ""}
              </div>
              <div className="home-schedule-course">
                <span className="home-schedule-code">{slot.code}</span>
                {slot.title ? (
                  <span className="home-schedule-title">{slot.title}</span>
                ) : null}
                {slot.place ? (
                  <span className="home-schedule-place">{slot.place}</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HomepageSchedule;
