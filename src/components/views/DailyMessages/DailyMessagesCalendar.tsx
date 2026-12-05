import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import dayjs from "dayjs";

import DatePicker from "react-date-picker";
import "react-date-picker/dist/DatePicker.css";
import "react-calendar/dist/Calendar.css";
// must follow react-date-picker css
import "../../stylesheets/DatePicker.css";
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
  view: "list" | "week" | "calendar";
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
          id: "week",
          label: "Week",
          active: view === "week",
          onClick: () => navigate(`/daily-messages/week${query}`),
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
  // day whose list shows the event (its own day when listed there)
  const homes: Record<number, string> = {};
  const listed: Record<string, Set<number>> = {};
  dates.forEach((d) => {
    cells[d] = { events: [] };
    seen[d] = new Set();
    listed[d] = new Set([
      ...(data.days[d]?.categories ?? []).flatMap((c) =>
        c.messages.map((m) => m.id)
      ),
      ...(data.events[d]?.events ?? []).map((e) => e.id),
    ]);
  });
  const addEvent = (m: DailyMessage, source: string) => {
    if (!m.event?.start || !matches(m, filters)) return;
    const d = dayjs(m.event.start).format("YYYY-MM-DD");
    if (!cells[d] || seen[d].has(m.id)) return;
    seen[d].add(m.id);
    cells[d].events.push(m);
    homes[m.id] = listed[d].has(m.id) ? d : source;
  };
  dates.forEach((d) => {
    (data.days[d]?.categories ?? [])
      .flatMap((c) => c.messages)
      .forEach((m) => addEvent(m, d));
    (data.events[d]?.events ?? []).forEach((e) => addEvent(e, d));
  });
  Object.values(cells).forEach((c) =>
    c.events.sort((a, b) =>
      (a.event?.start ?? "").localeCompare(b.event?.start ?? "")
    )
  );
  return { cells, homes };
};

const weekLabel = (start: dayjs.Dayjs) => {
  const end = start.add(6, "day");
  return start.isSame(end, "month")
    ? `${start.format("MMM. D")}–${end.format("D")}`
    : `${start.format("MMM. D")}–${end.format("MMM. D")}`;
};

const DailyMessagesCalendar = ({
  mode = "month",
}: {
  mode?: "month" | "week";
}) => {
  const params = useParams();
  const navigate = useNavigate();
  const today = todayISO();
  const week = mode === "week";
  const anchor = week
    ? (/^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "")
        ? dayjs(params.date)
        : dayjs()
      ).startOf("week")
    : /^\d{4}-\d{2}$/.test(params.month ?? "")
      ? dayjs(`${params.month}-01`)
      : dayjs().startOf("month");
  const key = anchor.format("YYYY-MM-DD");
  const dates = useMemo(
    () =>
      week
        ? Array.from({ length: 7 }, (_, i) =>
            anchor.add(i, "day").format("YYYY-MM-DD")
          )
        : gridOf(anchor),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, week]
  );
  const data = useMonth(dates);

  const { audience, setAudience, carry } = useAudience();
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const filters = { query, audience, kind: "all" as const };
  const built = data ? buildCells(dates, data, filters) : null;
  const cells = built?.cells;

  const pathFor = (d: dayjs.Dayjs) =>
    week
      ? `/daily-messages/week/${d.format("YYYY-MM-DD")}${carry()}`
      : `/daily-messages/calendar/${d.format("YYYY-MM")}${carry()}`;
  const step = (n: number) =>
    navigate(pathFor(week ? anchor.add(n, "week") : anchor.add(n, "month")));
  const unit = week ? "week" : "month";
  const isCurrent = anchor.isSame(dayjs(), week ? "week" : "month");
  const maxChips = week ? Infinity : MAX_CHIPS;

  return (
    <>
      <DailyMessagesHeader view={week ? "week" : "calendar"} query={carry()} />
      <ContentPane>
        <section className="board-feed dm">
          <div className="dm-date">
            <span aria-hidden />
            <button
              type="button"
              className="dm-date-step"
              aria-label={`Previous ${unit}`}
              onClick={() => step(-1)}
            >
              <span aria-hidden="true">‹</span>
            </button>
            <div className="dm-date-pick">
              {week ? (
                <>
                  <button
                    type="button"
                    className="dm-date-label"
                    aria-label="Pick a week"
                    aria-expanded={pickerOpen}
                    onClick={() => setPickerOpen((o) => !o)}
                  >
                    <span className="dm-date-name">{weekLabel(anchor)}</span>
                    <span className="dm-date-caret">▾</span>
                  </button>
                  <DatePicker
                    className="dm-date-picker"
                    isOpen={pickerOpen}
                    onCalendarClose={() => setPickerOpen(false)}
                    value={anchor.toDate()}
                    clearIcon={null}
                    calendarIcon={null}
                    onChange={(value) => {
                      if (value instanceof Date)
                        navigate(pathFor(dayjs(value).startOf("week")));
                    }}
                  />
                </>
              ) : (
                <span className="dm-date-label">
                  <span className="dm-date-name">
                    {anchor.format("MMM. YYYY")}
                  </span>
                </span>
              )}
            </div>
            <button
              type="button"
              className="dm-date-step"
              aria-label={`Next ${unit}`}
              onClick={() => step(1)}
            >
              <span aria-hidden="true">›</span>
            </button>
            <button
              type="button"
              className="dm-date-step dm-date-step--jump"
              aria-label={`This ${unit}`}
              title={`This ${unit}`}
              disabled={isCurrent}
              onClick={() => navigate(pathFor(dayjs().startOf(unit)))}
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
          <div
            className={week ? "dm-cal dm-cal--week" : "dm-cal"}
            role="grid"
            aria-busy={!cells}
          >
            {WEEKDAYS.map((w) => (
              <div key={w} className="dm-cal-head" role="columnheader">
                {w}
              </div>
            ))}
            {dates.map((d) => {
              const cell = cells?.[d];
              const outside = !week && !dayjs(d).isSame(anchor, "month");
              const extra = (cell?.events.length ?? 0) - maxChips;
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
                  <span className="dm-cal-num">
                    {week ? dayjs(d).format("MMM. D") : dayjs(d).date()}
                  </span>
                  {cell?.events.slice(0, maxChips).map((e) => (
                    <Tooltip
                      key={e.id}
                      contents
                      focusable={false}
                      text={tipFor(e)}
                    >
                      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
                      <span
                        className="dm-cal-event"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          navigate(
                            `/daily-messages/${built?.homes[e.id] ?? d}${carry({
                              type: "events",
                            })}#m-${e.id}`
                          );
                        }}
                      >
                        <span className="dm-cal-time">{chipTime(e)}</span>{" "}
                        {e.title}
                        {week && e.event?.venue && (
                          <span className="dm-cal-venue">{e.event.venue}</span>
                        )}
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
