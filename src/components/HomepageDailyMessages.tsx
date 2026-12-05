import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import dayjs from "dayjs";

import "./views/BulletinsDiscussions/BoardFeed.css";
import { Line } from "./ui";
import { useAppSelector } from "../lib/store";
import { getCurrUser } from "../lib/authSlice";
import {
  DailyMessage,
  DailyMessagesDay,
  Filters,
  defaultAudience,
  fetchDay,
  fetchEvents,
  foldEvents,
  matches,
} from "./views/DailyMessages/dailyMessagesData";

const HOME_LIMIT = 6;
// skip empty days (e.g. weekends)
const LOOKBACK_DAYS = 3;

const KINDS: { value: Filters["kind"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "events", label: "Events" },
  { value: "announcements", label: "Announcements" },
];

const loadLatest = async (): Promise<DailyMessagesDay | null> => {
  for (let i = 0; i <= LOOKBACK_DAYS; i += 1) {
    const date = dayjs().subtract(i, "day").format("YYYY-MM-DD");
    // eslint-disable-next-line no-await-in-loop
    const day = await fetchDay(date).catch(() => null);
    if (day && day.categories.some((c) => c.messages.length > 0)) return day;
  }
  return null;
};

const eventTime = (m: DailyMessage) => {
  if (!m.event?.start) return "";
  const start = dayjs(m.event.start);
  const time = m.event.allDay ? "" : `, ${start.format("h:mm a")}`;
  const now = dayjs();
  if (start.isSame(now, "day")) return `Today${time}`;
  if (start.isSame(now.add(1, "day"), "day")) return `Tomorrow${time}`;
  return `${start.format("ddd, MMM D")}${time}`;
};

const HomepageDailyMessages = () => {
  const currUser = useAppSelector(getCurrUser);
  const [day, setDay] = useState<DailyMessagesDay | null | undefined>(
    undefined
  );
  const [kind, setKind] = useState<Filters["kind"]>("all");

  useEffect(() => {
    let live = true;
    Promise.all([
      loadLatest(),
      fetchEvents(dayjs().format("YYYY-MM-DD")).catch(() => null),
    ]).then(([d, events]) => {
      if (live) setDay(foldEvents(d, events));
    });
    return () => {
      live = false;
    };
  }, []);

  const filters = {
    query: "",
    audience: defaultAudience(currUser?.type),
    kind,
  };
  const isToday = (m: DailyMessage) =>
    !!m.event?.start && dayjs(m.event.start).isSame(dayjs(), "day");
  const all = (day?.categories ?? []).flatMap((c) =>
    c.messages.filter((m) => matches(m, filters))
  );
  // today's events first
  const messages = [
    ...all
      .filter(isToday)
      .sort((a, b) => a.event!.start.localeCompare(b.event!.start)),
    ...all.filter((m) => !isToday(m)),
  ];

  return (
    <div className="home-daily-messages">
      <h3 className="home-bulletins-heading">
        <Link to="/daily-messages">Daily Messages</Link>
      </h3>
      <div className="board-table">
        <div className="board-table-header">
          <div className="board-tabs" role="group" aria-label="Filter by type">
            {KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                className={`board-tab${kind === k.value ? " is-active" : ""}`}
                aria-pressed={kind === k.value}
                onClick={() => setKind(k.value)}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>
        <div className="board-table-body">
          {day === undefined &&
            [...Array(HOME_LIMIT)].map((_, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <div className="board-table-row" key={i}>
                <div className="board-table-row-main">
                  <Line width="70%" />
                </div>
                <span className="board-table-date">
                  <Line width="90%" center />
                </span>
              </div>
            ))}
          {day === null && (
            <div className="board-table-row home-daily-messages-empty">
              No recent daily messages.
            </div>
          )}
          {day &&
            messages.slice(0, HOME_LIMIT).map((m) => (
              <div className="board-table-row" key={m.id}>
                <div className="board-table-row-main">
                  <div className="board-table-row-headline">
                    <Link
                      className="board-table-title"
                      to={`/daily-messages/${day.date}`}
                    >
                      {m.title}
                    </Link>
                  </div>
                </div>
                {/* match Bulletin row height */}
                <span className="board-table-date">
                  {eventTime(m) || "\u00a0"}
                </span>
              </div>
            ))}
          {day && messages.length === 0 && (
            <div className="board-table-row home-daily-messages-empty">
              Nothing here today.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HomepageDailyMessages;
