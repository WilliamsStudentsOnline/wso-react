import React, { useEffect, useMemo, useState } from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import dayjs from "dayjs";

import DatePicker from "react-date-picker";
import "react-date-picker/dist/DatePicker.css";
import "react-calendar/dist/Calendar.css";
// must follow react-date-picker css
import "../../stylesheets/DatePicker.css";
import "../BulletinsDiscussions/BoardFeed.css";
import "../../stylesheets/DailyMessages.css";
import { ContentPane, Line, SearchBar } from "../../ui";
import { DailyMessagesHeader } from "./DailyMessagesCalendar";
import { sanitizeHtml } from "./sanitizeHtml";
import { LazyMotion, MotionConfig } from "motion/react";
import { Collapse } from "../CoursesPreview/Collapse";
import { useAudience } from "./useAudience";
import { usePicker } from "./usePicker";
import {
  Audience,
  DailyMessage,
  DayResult,
  Filters,
  matches,
  todayISO,
  lastISO,
  useWeek,
  weekOf,
} from "./dailyMessagesData";

const loadMotionFeatures = () =>
  import("../CoursesPreview/motionFeatures").then((mod) => mod.default);

const AUDIENCES: { value: Audience | "all"; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "students", label: "Students" },
  { value: "faculty", label: "Faculty" },
  { value: "staff", label: "Staff" },
];

const KINDS: { value: Filters["kind"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "events", label: "Events" },
  { value: "announcements", label: "Announcements" },
];

const isISODate = (s?: string) =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayjs(s).isValid();

const countAll = (d: DayResult) =>
  (d?.categories ?? []).reduce((n, c) => n + c.messages.length, 0);

const when = (m: DailyMessage, date: string) => {
  if (!m.event?.start) return "";
  const start = dayjs(m.event.start);
  const time = m.event.allDay ? "All day" : start.format("h:mm a");
  return start.format("YYYY-MM-DD") === date
    ? time
    : `${start.format("ddd, MMM D")}, ${time}`;
};

const MessageRow = ({
  m,
  date,
  open,
  onToggle,
}: {
  m: DailyMessage;
  date: string;
  open: boolean;
  onToggle: () => void;
}) => {
  const place = [m.event?.venue, m.event?.room].filter(Boolean).join(", ");
  const from = m.organizations || m.author.department || m.author.name;
  const meta = [place, from].filter(Boolean).join(" · ");
  const html = useMemo(
    () => (m.bodyHtml ? sanitizeHtml(m.bodyHtml) : ""),
    [m.bodyHtml]
  );

  const firstParagraph =
    (m.body || m.summary)
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .find(Boolean) ?? "";

  const renderFull = () => {
    if (html) {
      // sanitized by sanitizeHtml
      // eslint-disable-next-line react/no-danger
      return <div dangerouslySetInnerHTML={{ __html: html }} />;
    }
    return (m.body || m.summary)
      .split(/\n{2,}/)
      .filter((p) => p.trim())
      .map((p, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <p key={i}>{p}</p>
      ));
  };

  return (
    <li
      id={`m-${m.id}`}
      className={`board-list__row dm-row${open ? " is-open" : ""}`}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div className="dm-row-head" onClick={onToggle}>
        <div className="dm-title-row">
          <button type="button" className="dm-title" aria-expanded={open}>
            {m.title}
          </button>
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <span className="dm-icons" onClick={(e) => e.stopPropagation()}>
            {m.ticketUrl && (
              <a
                href={m.ticketUrl}
                target="_blank"
                rel="noreferrer"
                title="Tickets"
                aria-label="Tickets"
              >
                <i className="material-icons" aria-hidden>
                  confirmation_number
                </i>
              </a>
            )}
            {m.moreUrl && (
              <a
                href={m.moreUrl}
                target="_blank"
                rel="noreferrer"
                title="More info"
                aria-label="More info"
              >
                <i className="material-icons" aria-hidden>
                  open_in_new
                </i>
              </a>
            )}
            {m.url && (
              <a
                href={m.url}
                target="_blank"
                rel="noreferrer"
                title="Williams calendar"
                aria-label="Williams calendar"
              >
                <i className="material-icons" aria-hidden>
                  event
                </i>
              </a>
            )}
          </span>
        </div>
        <div className="board-list__line board-list__meta">
          <span>{meta}</span>
          <span className="board-list__date">{when(m, date)}</span>
        </div>
      </div>
      <Collapse open={!open}>
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <div className="dm-preview" onClick={onToggle}>
          <p>{firstParagraph}</p>
        </div>
      </Collapse>
      <Collapse open={open}>
        <div className="dm-text">{renderFull()}</div>
      </Collapse>
    </li>
  );
};

const DailyMessagesMain = () => {
  const params = useParams();
  const navigate = useNavigate();
  const today = todayISO();
  const last = lastISO();
  const date =
    isISODate(params.date) && params.date! <= last ? params.date! : today;
  const dates = useMemo(() => weekOf(date), [date]);
  const { days, loaded, error } = useWeek(dates);

  const [query, setQuery] = useState("");
  const { audience, setAudience, carry } = useAudience();
  const [searchParams] = useSearchParams();
  const [kind, setKind] = useState<Filters["kind"]>(
    KINDS.find((k) => k.value === searchParams.get("type"))?.value ?? "all"
  );
  const location = useLocation();
  const linkedId = Number(location.hash.match(/^#m-(\d+)$/)?.[1]) || null;
  const [openIds, setOpenIds] = useState<Set<number>>(
    new Set(linkedId ? [linkedId] : [])
  );

  const base = { query, audience, kind };
  const go = (d: string) => {
    setOpenIds(new Set());
    navigate(`/daily-messages/${d}${carry()}`);
  };
  const day = days[date];

  useEffect(() => {
    if (linkedId) setOpenIds((prev) => new Set(prev).add(linkedId));
  }, [linkedId]);

  useEffect(() => {
    if (loaded && linkedId)
      document.getElementById(`m-${linkedId}`)?.scrollIntoView();
  }, [loaded, linkedId]);
  const groups = (day?.categories ?? []).map((c) => ({
    name: c.name,
    messages: c.messages.filter((m) => matches(m, base)),
  }));
  const visible = groups.filter((g) => g.messages.length > 0);

  const toggle = (id: number) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const renderList = () => {
    if (!loaded) {
      return (
        <ul className="board-list">
          {[...Array(8)].map((_, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <li className="board-list__row" key={i}>
              <Line width="50%" />
              <Line width="70%" />
              <Line width="30%" />
            </li>
          ))}
        </ul>
      );
    }
    if (!day || countAll(day) === 0) {
      return (
        <p className="dm-empty">
          We don&apos;t have any daily messages for this day.
        </p>
      );
    }
    if (visible.length === 0) {
      return (
        <p className="dm-empty">
          No messages match these filters.{" "}
          <button
            type="button"
            className="board-text-btn"
            onClick={() => {
              setQuery("");
              setAudience("all");
              setKind("all");
            }}
          >
            Clear filters
          </button>
        </p>
      );
    }
    return visible.map((g) => (
      <div key={g.name} className="dm-group">
        <h3>
          {g.name}
          <span className="dm-group-count">({g.messages.length})</span>
        </h3>
        <ul className="board-list">
          {g.messages.map((m) => (
            <MessageRow
              key={m.id}
              m={m}
              date={date}
              open={openIds.has(m.id)}
              onToggle={() => toggle(m.id)}
            />
          ))}
        </ul>
      </div>
    ));
  };

  const picker = usePicker();
  const step = (n: number) => {
    const next = dayjs(date).add(n, "day").format("YYYY-MM-DD");
    if (next <= last) go(next);
  };

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadMotionFeatures} strict>
        <DailyMessagesHeader view="list" query={carry()} />
        <ContentPane>
          <section className="board-feed dm">
            <div className="dm-date">
              <span aria-hidden />
              <button
                type="button"
                className="dm-date-step"
                aria-label="Previous day"
                onClick={() => step(-1)}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <div className="dm-date-pick">
                <button
                  type="button"
                  className="dm-date-label"
                  aria-label="Pick a date"
                  aria-expanded={picker.open}
                  onClick={picker.toggle}
                >
                  <span
                    className={
                      date === today
                        ? "dm-date-name dm-date-name--today"
                        : "dm-date-name"
                    }
                  >
                    {dayjs(date).format("ddd, MMM. D")}
                  </span>
                  <span className="dm-date-caret">▾</span>
                </button>
                <DatePicker
                  className="dm-date-picker"
                  isOpen={picker.open}
                  onCalendarClose={picker.close}
                  value={dayjs(date).toDate()}
                  maxDate={dayjs(last).toDate()}
                  clearIcon={null}
                  calendarIcon={null}
                  onChange={(value) => {
                    if (value instanceof Date)
                      go(dayjs(value).format("YYYY-MM-DD"));
                  }}
                />
              </div>
              <button
                type="button"
                className="dm-date-step"
                aria-label="Next day"
                disabled={date >= last}
                onClick={() => step(1)}
              >
                <span aria-hidden="true">›</span>
              </button>
              <button
                type="button"
                className="dm-date-step dm-date-step--jump"
                aria-label="Jump to today"
                title="Today"
                disabled={date === today}
                onClick={() => go(today)}
              >
                <span aria-hidden="true">»</span>
              </button>
            </div>

            <div className="dm-controls">
              <SearchBar
                id="dm-search"
                className="dm-search"
                hideSubmit
                value={query}
                onChange={setQuery}
                onSubmit={(e) => e.preventDefault()}
                placeholder="Search titles, senders, places"
              />
              <label className="dm-field">
                <span className="dm-field-label">Type</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as Filters["kind"])}
                >
                  {KINDS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="dm-field">
                <span className="dm-field-label">Audience</span>
                <select
                  value={audience}
                  onChange={(e) =>
                    setAudience(e.target.value as Filters["audience"])
                  }
                >
                  {AUDIENCES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {renderList()}
            <p className="dm-footer">
              {error && `${error} `}
              {day?.updateTime &&
                `Last updated ${dayjs(day.updateTime).format("MMM D, h:mm a")}.`}
            </p>
          </section>
        </ContentPane>
      </LazyMotion>
    </MotionConfig>
  );
};

export default DailyMessagesMain;
