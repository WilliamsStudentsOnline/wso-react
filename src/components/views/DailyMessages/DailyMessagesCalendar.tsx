import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import dayjs from "dayjs";

import "../../stylesheets/DailyMessages.css";
import { ContentPane, ServiceHeader } from "../../ui";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser } from "../../../lib/authSlice";
import {
  DailyMessage,
  DayResult,
  EventsDay,
  Filters,
  defaultAudience,
  fetchDay,
  fetchEvents,
  matches,
  todayISO,
} from "./dailyMessagesData";

const MAX_CHIPS = 3;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const DailyMessagesHeader = ({
  view,
}: {
  view: "list" | "calendar";
}) => {
  const navigate = useNavigate();
  return (
    <ServiceHeader
      title="Daily Messages"
      tabs={[
        {
          type: "button",
          id: "list",
          label: "List",
          active: view === "list",
          onClick: () => navigate("/daily-messages"),
        },
        {
          type: "button",
          id: "calendar",
          label: "Calendar",
          active: view === "calendar",
          onClick: () => navigate("/daily-messages/calendar"),
        },
      ]}
    />
  );
};

const gridOf = (month: dayjs.Dayjs) => {
  const first = month.startOf("month");
  const weeks = Math.ceil((first.day() + month.daysInMonth()) / 7);
  const start = first.subtract(first.day(), "day");
  return Array.from({ length: weeks * 7 }, (_, i) =>
    start.add(i, "day").format("YYYY-MM-DD")
  );
};

type Cell = { messages: number; events: DailyMessage[] };

const useMonth = (dates: string[]) => {
  const key = dates.join(",");
  const [data, setData] = useState<{
    days: Record<string, DayResult>;
    events: Record<string, EventsDay | null>;
  } | null>(null);

  useEffect(() => {
    let live = true;
    setData(null);
    Promise.all([
      Promise.all(dates.map((d) => fetchDay(d).catch(() => null))),
      Promise.all(dates.map((d) => fetchEvents(d).catch(() => null))),
    ]).then(([days, events]) => {
      if (!live) return;
      setData({
        days: Object.fromEntries(dates.map((d, i) => [d, days[i]])),
        events: Object.fromEntries(dates.map((d, i) => [d, events[i]])),
      });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return data;
};

const buildCells = (
  dates: string[],
  data: NonNullable<ReturnType<typeof useMonth>>,
  filters: Omit<Filters, "category">
) => {
  const cells: Record<string, Cell> = {};
  const seen: Record<string, Set<number>> = {};
  dates.forEach((d) => {
    cells[d] = { messages: 0, events: [] };
    seen[d] = new Set();
  });
  const addEvent = (m: DailyMessage) => {
    if (!m.event?.start || !matches(m, filters)) return;
    const d = dayjs(m.event.start).format("YYYY-MM-DD");
    if (!cells[d] || seen[d].has(m.id)) return;
    seen[d].add(m.id);
    cells[d].events.push(m);
  };
  dates.forEach((d) => {
    const messages = (data.days[d]?.categories ?? []).flatMap(
      (c) => c.messages
    );
    cells[d].messages = messages.filter((m) => matches(m, filters)).length;
    messages.forEach(addEvent);
    (data.events[d]?.events ?? []).forEach((e) => {
      if (!e.event?.start || !matches(e, filters) || seen[d].has(e.id)) return;
      seen[d].add(e.id);
      cells[d].events.push(e);
    });
  });
  Object.values(cells).forEach((c) =>
    c.events.sort((a, b) =>
      (a.event?.start ?? "").localeCompare(b.event?.start ?? "")
    )
  );
  return cells;
};

const DailyMessagesCalendar = () => {
  const params = useParams();
  const navigate = useNavigate();
  const today = todayISO();
  const month = /^\d{4}-\d{2}$/.test(params.month ?? "")
    ? dayjs(`${params.month}-01`)
    : dayjs().startOf("month");
  const dates = useMemo(() => gridOf(month), [month.format("YYYY-MM")]);
  const data = useMonth(dates);

  const currUser = useAppSelector(getCurrUser);
  const [audienceChoice, setAudience] = useState<Filters["audience"] | null>(
    null
  );
  const audience = audienceChoice ?? defaultAudience(currUser?.type);
  const [kind, setKind] = useState<Filters["kind"]>("all");
  const filters = { query: "", audience, kind };
  const cells = data ? buildCells(dates, data, filters) : null;

  const goMonth = (n: number) =>
    navigate(
      `/daily-messages/calendar/${month.add(n, "month").format("YYYY-MM")}`
    );

  return (
    <>
      <DailyMessagesHeader view="calendar" />
      <ContentPane>
        <section className="board-feed dm">
          <div className="dm-date">
            <span aria-hidden />
            <button
              type="button"
              className="dm-date-step"
              aria-label="Previous month"
              onClick={() => goMonth(-1)}
            >
              <span aria-hidden="true">‹</span>
            </button>
            <div className="dm-date-pick">
              <span className="dm-date-label">
                <span className="dm-date-name">
                  {month.format("MMMM YYYY")}
                </span>
              </span>
            </div>
            <button
              type="button"
              className="dm-date-step"
              aria-label="Next month"
              onClick={() => goMonth(1)}
            >
              <span aria-hidden="true">›</span>
            </button>
            <button
              type="button"
              className="dm-date-step dm-date-step--jump"
              aria-label="This month"
              title="This month"
              disabled={month.isSame(dayjs(), "month")}
              onClick={() => navigate("/daily-messages/calendar")}
            >
              <span aria-hidden="true">»</span>
            </button>
          </div>

          <div className="dm-controls dm-controls--end">
            <label className="dm-field">
              <span>Audience</span>
              <select
                value={audience}
                onChange={(e) =>
                  setAudience(e.target.value as Filters["audience"])
                }
              >
                <option value="all">Everyone</option>
                <option value="students">Students</option>
                <option value="faculty">Faculty</option>
                <option value="staff">Staff</option>
              </select>
            </label>
            <label className="dm-field">
              <span>Type</span>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as Filters["kind"])}
              >
                <option value="all">All</option>
                <option value="events">Events</option>
                <option value="announcements">Announcements</option>
              </select>
            </label>
          </div>

          <div className="dm-cal" role="grid" aria-busy={!cells}>
            {WEEKDAYS.map((w) => (
              <div key={w} className="dm-cal-head" role="columnheader">
                {w}
              </div>
            ))}
            {dates.map((d) => {
              const cell = cells?.[d];
              const outside = !dayjs(d).isSame(month, "month");
              const extra = (cell?.events.length ?? 0) - MAX_CHIPS;
              return (
                <button
                  key={d}
                  type="button"
                  role="gridcell"
                  className={[
                    "dm-cal-day",
                    outside && "is-outside",
                    d === today && "is-today",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  aria-label={`${dayjs(d).format("dddd, MMMM D")}: ${
                    cell
                      ? `${cell.messages} messages, ${cell.events.length} events`
                      : "loading"
                  }`}
                  onClick={() => navigate(`/daily-messages/${d}`)}
                >
                  <span className="dm-cal-top">
                    <span className="dm-cal-num">{dayjs(d).date()}</span>
                    {cell && cell.messages > 0 && (
                      <span className="dm-cal-count">{cell.messages}</span>
                    )}
                  </span>
                  {cell?.events.slice(0, MAX_CHIPS).map((e) => (
                    <span key={e.id} className="dm-cal-event">
                      <span className="dm-cal-time">
                        {e.event?.allDay
                          ? "All day"
                          : dayjs(e.event!.start)
                              .format("h:mma")
                              .replace(":00", "")}
                      </span>{" "}
                      {e.title}
                    </span>
                  ))}
                  {extra > 0 && (
                    <span className="dm-cal-more">+{extra} more</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </ContentPane>
    </>
  );
};

export default DailyMessagesCalendar;
