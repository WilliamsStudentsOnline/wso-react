import React from "react";
import { Link } from "react-router";
import { AnimatePresence, m } from "motion/react";
import {
  firstCode,
  coursePagePath,
  meetingText,
  normalizeDays,
} from "./courseUtils";
import { MyCourse } from "./MyCourses";
import Tooltip from "./Tooltip";

const DAY_NAMES: Array<[string, string]> = [
  ["M", "Mon"],
  ["T", "Tue"],
  ["W", "Wed"],
  ["R", "Thu"],
  ["F", "Fri"],
];
const PALETTE_SIZE = 6;
const MotionLink = m.create(Link);
const START_HOUR = 8;
const DAY_END_HOUR = 16;
const LATE_END_HOUR = 22;

const minutes = (time?: string) => {
  if (!time) return NaN;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

const hourLabel = (h: number) =>
  `${h % 12 === 0 ? 12 : h % 12} ${h >= 12 ? "pm" : "am"}`;

type Block = {
  key: string;
  entry: MyCourse;
  day: string;
  start: number;
  end: number;
  component: string;
  code: string;
  title: string;
  lane: number;
  lanes: number;
};

const assignLanes = (blocks: Block[]) => {
  const sorted = blocks
    .slice()
    .sort((a, b) => a.start - b.start || a.end - b.end);
  let cluster: Block[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const close = () => {
    cluster.forEach((b) => {
      // eslint-disable-next-line no-param-reassign
      b.lanes = laneEnds.length;
    });
    cluster = [];
    laneEnds = [];
  };
  sorted.forEach((b) => {
    if (cluster.length && b.start >= clusterEnd) close();
    let lane = laneEnds.findIndex((end) => end <= b.start);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(b.end);
    } else {
      laneEnds[lane] = b.end;
    }
    // eslint-disable-next-line no-param-reassign
    b.lane = lane;
    cluster.push(b);
    clusterEnd = Math.max(clusterEnd, b.end);
  });
  close();
};

type MyTimetableProps = {
  entries: MyCourse[];
  colorOf: (entry: MyCourse) => number;
  strm: number;
  label: string;
  compact?: boolean;
  highlightId?: number;
  ghostId?: number;
  hoverId?: number | null;
};

const MyTimetable = ({
  entries,
  colorOf,
  strm,
  label,
  compact = false,
  highlightId,
  ghostId,
  hoverId,
}: MyTimetableProps) => {
  const blocks: Block[] = [];
  entries.forEach((entry) => {
    (entry.sections || []).forEach((s) => {
      (s.meetings || []).forEach((m, mi) => {
        const start = minutes(m.start);
        const end = minutes(m.end);
        if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return;
        normalizeDays(m.days)
          .split("")
          .forEach((day) => {
            if (!DAY_NAMES.some(([d]) => d === day)) return;
            blocks.push({
              key: `${entry.id}-${s.classNbr}-${mi}-${day}`,
              entry,
              day,
              start,
              end,
              component: s.component || "",
              code: s.code || firstCode(entry),
              title: `${s.code || firstCode(entry)} ${s.component || ""} ${
                s.section || ""
              }: ${entry.title || ""}\n${meetingText(m)}${
                m.facility ? `, ${m.facility}` : ""
              }`,
              lane: 0,
              lanes: 1,
            });
          });
      });
    });
  });

  const days = DAY_NAMES;
  const first = START_HOUR;
  const endHour = blocks.some((b) => b.end > DAY_END_HOUR * 60)
    ? LATE_END_HOUR
    : DAY_END_HOUR;
  const hours = Array.from(
    { length: endHour - START_HOUR },
    (_, i) => START_HOUR + i
  );
  days.forEach(([d]) => assignLanes(blocks.filter((b) => b.day === d)));
  const hovering = blocks.some((b) => b.entry.id === hoverId);
  const hoverClass = (b: Block) => {
    if (!hovering) return "";
    return b.entry.id === hoverId ? " cp-tt-block--hover" : " cp-tt-block--dim";
  };

  return (
    <div className={compact ? "cp-tt-wrap cp-tt-wrap--compact" : "cp-tt-wrap"}>
      <div
        className="cp-tt"
        role="group"
        aria-label={`Timetable for ${label}`}
        style={
          {
            "--tt-days": days.length,
            "--tt-hours": hours.length,
          } as React.CSSProperties
        }
      >
        <span aria-hidden="true" />
        {days.map(([d, name]) => (
          <span key={d} className="cp-tt-dayname">
            {compact ? d : name}
          </span>
        ))}
        <div className="cp-tt-times" aria-hidden="true">
          {hours.map((h, i) => (
            <span
              key={h}
              className="cp-tt-time"
              style={{ top: `calc(var(--tt-hour) * ${i})` }}
            >
              {hourLabel(h)}
            </span>
          ))}
        </div>
        {days.map(([d, name]) => (
          <div key={d} className="cp-tt-day" role="group" aria-label={name}>
            <AnimatePresence initial={false}>
              {blocks
                .filter((b) => b.day === d)
                .map((b) => {
                  const code = b.code || b.entry.title || "";
                  const style = {
                    top: `calc(var(--tt-hour) * ${(b.start - first * 60) / 60})`,
                    height: `calc(var(--tt-hour) * ${(b.end - b.start) / 60})`,
                    left: `calc(${(b.lane / b.lanes) * 100}% + 1px)`,
                    width: `calc(${100 / b.lanes}% - 2px)`,
                  };
                  if (compact) {
                    const kind =
                      b.entry.id === highlightId ? "accent" : "muted";
                    return (
                      <span
                        key={b.key}
                        className={`cp-tt-block cp-tt-block--${kind}`}
                        style={style}
                      >
                        <span className="cp-tt-code">{code}</span>
                      </span>
                    );
                  }
                  if (ghostId !== undefined && b.entry.id === ghostId) {
                    return (
                      <span
                        key={b.key}
                        className="cp-tt-block cp-tt-ghost"
                        style={style}
                      >
                        <span className="cp-tt-code">{code}</span>
                        <span className="cp-tt-comp">{b.component}</span>
                      </span>
                    );
                  }
                  return (
                    <Tooltip key={b.key} text={b.title} contents>
                      <MotionLink
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className={`cp-tt-block cp-tt-c${
                          colorOf(b.entry) % PALETTE_SIZE
                        }${hoverClass(b)}`}
                        to={coursePagePath(b.entry.crseID || "", strm)}
                        state={{ fromList: true }}
                        style={style}
                      >
                        <span className="cp-tt-code">{code}</span>
                        <span className="cp-tt-comp">{b.component}</span>
                      </MotionLink>
                    </Tooltip>
                  );
                })}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MyTimetable;
