import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import dayjs from "dayjs";

import "../../stylesheets/DailyMessages.css";
import { ContentPane, SearchBar, ServiceHeader } from "../../ui";
import { useAudience } from "./useAudience";
import Tooltip from "../CoursesPreview/Tooltip";
import {
  DailyMessage,
  DayResult,
  EventsDay,
  Filters,
  fetchDay,
  fetchEvents,
  matches,
  todayISO,
} from "./dailyMessagesData";

const MAX_CHIPS = 5;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const DailyMessagesHeader = ({
  view,
  query = "",
}: {
  view: "list" | "calendar";
  query?: string;
}) => {
  const navigate = useNavigate();
  return (
    <ServiceHeader
      title="Daily Messages"
      tabs={[
        {
          type: "button",
          id: "list",
          label: "Day",
          active: view === "list",
          onClick: () => navigate(`/daily-messages${query}`),
        },
        {
          type: "button",
          id: "calendar",
          label: "Month",
          active: view === "calendar",
          onClick: () => navigate(`/daily-messages/calendar${query}`),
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

type Cell = { events: DailyMessage[] };

const chipTime = (e: DailyMessage) =>
  e.event?.allDay
    ? "All day"
    : dayjs(e.event!.start).format("h:mma").replace(":00", "");

const tipFor = (e: DailyMessage) => {
  const when = e.event?.allDay
    ? "All day"
    : e.event?.timeFormatted || chipTime(e);
  const where = [e.event?.venue, e.event?.room].filter(Boolean).join(", ");
  return (
    <span className="dm-tip">
      <span className="dm-tip-title">{e.title}</span>
      <span className="dm-tip-meta">
        <span className="dm-cal-time">{when}</span>
        {where && ` · ${where}`}
      </span>
    </span>
  );
};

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
    cells[d] = { events: [] };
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

  const { audience, setAudience, carry } = useAudience();
  const [query, setQuery] = useState("");
  const filters = { query, audience, kind: "all" as const };
  const cells = data ? buildCells(dates, data, filters) : null;

  const goMonth = (n: number) =>
    navigate(
      `/daily-messages/calendar/${month.add(n, "month").format("YYYY-MM")}${carry()}`
    );

  return (
    <>
      <DailyMessagesHeader view="calendar" query={carry()} />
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
                  {month.format("MMM. YYYY")}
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
              onClick={() => navigate(`/daily-messages/calendar${carry()}`)}
            >
              <span aria-hidden="true">»</span>
            </button>
          </div>

          <div className="dm-controls">
            <SearchBar
              id="dm-cal-search"
              className="dm-search"
              hideSubmit
              value={query}
              onChange={setQuery}
              onSubmit={(e) => e.preventDefault()}
              placeholder="Search events"
            />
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
                    cell ? `${cell.events.length} events` : "loading"
                  }`}
                  onClick={() =>
                    navigate(`/daily-messages/${d}${carry({ type: "events" })}`)
                  }
                >
                  <span className="dm-cal-num">{dayjs(d).date()}</span>
                  {cell?.events.slice(0, MAX_CHIPS).map((e) => (
                    <Tooltip
                      key={e.id}
                      contents
                      focusable={false}
                      text={tipFor(e)}
                    >
                      <span className="dm-cal-event">
                        <span className="dm-cal-time">{chipTime(e)}</span>{" "}
                        {e.title}
                      </span>
                    </Tooltip>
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
