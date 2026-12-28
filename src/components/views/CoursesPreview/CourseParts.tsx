import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router";
import {
  CoursesCourseHistoryEntry,
  CoursesInstructorResponse,
  CoursesSectionResponse,
} from "wso-api-client/lib/services/types";
import {
  coursesPath,
  Dreq,
  groupCrossListed,
  hasMultipleCodes,
  meetingsText,
  professorPath,
  sectionName,
  strmLabel,
  uniqueInstructors,
} from "./courseUtils";
import { termOf, useMyCourses } from "./MyCourses";
import MyTimetable from "./MyTimetable";
import Tooltip from "./Tooltip";
import CatalogText from "./CatalogText";

export const DreqBadges = ({ dreqs }: { dreqs: Dreq[] }) =>
  dreqs.length ? (
    <span className="cp-dreq">
      {dreqs.map((d) => (
        <span key={d.key} className={`cp-dreq-badge cp-dreq-badge--${d.kind}`}>
          {d.badge}
        </span>
      ))}
    </span>
  ) : null;

export const PageTitle = ({
  prefix,
  children,
}: {
  prefix?: string;
  children: React.ReactNode;
}) => (
  <h2 className="cp-page-title">
    {prefix && <span className="cp-page-prefix">{prefix}</span>}
    {children}
  </h2>
);

const useFromList = () => {
  const location = useLocation();
  return !!(
    location.state && (location.state as { fromList?: boolean }).fromList
  );
};

export const BackButton = () => {
  const navigate = useNavigate();
  return useFromList() ? (
    <button type="button" className="cp-back" onClick={() => navigate(-1)}>
      <span aria-hidden="true">←</span> Back
    </button>
  ) : (
    <Link className="cp-back" to={coursesPath}>
      <span aria-hidden="true">←</span> Back
    </Link>
  );
};

type Tab<T> = { key: T; label: string; disabled?: boolean; tip?: string };

export const TabBar = <T extends string>({
  label,
  tabs,
  active,
  onChange,
  idPrefix,
  panelPrefix,
}: {
  label: string;
  tabs: ReadonlyArray<Tab<T>>;
  active: T;
  onChange: (next: T) => void;
  idPrefix: string;
  panelPrefix: string;
}) => {
  const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const enabled = tabs.filter((t) => !t.disabled).map((t) => t.key);
    const i = enabled.indexOf(active);
    const next =
      enabled[
        (i + (e.key === "ArrowRight" ? 1 : enabled.length - 1)) % enabled.length
      ];
    onChange(next);
    const el = document.getElementById(`${idPrefix}-${next}`);
    if (el) el.focus();
  };
  return (
    <div className="cp-tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <Tooltip key={t.key} text={t.tip} contents>
          <button
            type="button"
            role="tab"
            id={`${idPrefix}-${t.key}`}
            aria-selected={active === t.key}
            aria-controls={`${panelPrefix}-${t.key}`}
            aria-disabled={t.disabled || undefined}
            tabIndex={active === t.key ? 0 : -1}
            className={`cp-tab${active === t.key ? " on" : ""}${
              t.disabled ? " cp-tab--disabled" : ""
            }`}
            onClick={() => !t.disabled && onChange(t.key)}
            onKeyDown={onKey}
          >
            {t.label}
          </button>
        </Tooltip>
      ))}
    </div>
  );
};

export const Block = ({ label, value }: { label: string; value?: string }) =>
  value && value.trim() ? (
    <div className="cp-cat-block">
      <h5>{label}</h5>
      <p>
        <CatalogText text={value} />
      </p>
    </div>
  ) : null;

export const Instructor = ({
  instructor,
}: {
  instructor: CoursesInstructorResponse;
}) =>
  instructor.userID ? (
    <Link
      className="cp-prof"
      to={professorPath(instructor.userID)}
      state={{ fromList: true }}
      title={`${instructor.name}'s professor page`}
    >
      {instructor.name}
    </Link>
  ) : (
    <>{instructor.name}</>
  );

export const InstructorList = ({
  instructors = [],
}: {
  instructors?: CoursesInstructorResponse[];
}) => (
  <>
    {instructors.map((i, n) => (
      <React.Fragment key={i.userID || i.name}>
        {n > 0 && ", "}
        <Instructor instructor={i} />
      </React.Fragment>
    ))}
  </>
);

export const Facts = ({
  facts,
}: {
  facts: Array<[string, string | number | undefined]>;
}) =>
  facts.length ? (
    <dl className="cp-facts">
      {facts.map(([k, v]) => (
        <div key={k}>
          <dt>{k}:</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  ) : null;

const HISTORY_PREVIEW = 3;

export const OfferedHistory = ({
  history,
  strm,
  onPick,
}: {
  history: CoursesCourseHistoryEntry[];
  strm?: number;
  onPick: (entry: CoursesCourseHistoryEntry) => void;
}) => {
  const [all, setAll] = useState(false);
  const newer =
    strm === undefined
      ? []
      : history.filter((h) => h.strm !== undefined && h.strm > strm);
  const earlier = history.filter((h) =>
    strm === undefined ? true : h.strm !== undefined && h.strm < strm
  );
  const previewed = new Set(
    newer
      .concat(earlier.slice(0, HISTORY_PREVIEW))
      .map((h) => h.strm)
      .concat(strm === undefined ? [] : [strm])
  );
  const shown = all ? history : history.filter((h) => previewed.has(h.strm));
  return (
    <>
      <ul className="cp-history">
        {shown.map((h) => (
          <li key={h.strm}>
            <button
              type="button"
              className={h.strm === strm ? "cp-history--current" : ""}
              aria-current={h.strm === strm ? "true" : undefined}
              onClick={() => onPick(h)}
            >
              {h.label}
            </button>
            <span>
              <InstructorList instructors={h.instructors} />
              {h.status === "cancelled" && " (cancelled)"}
            </span>
          </li>
        ))}
      </ul>
      {(all || shown.length < history.length) && (
        <button
          type="button"
          className="cp-history-toggle"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? "Show fewer" : `Show all (${history.length})`}
        </button>
      )}
    </>
  );
};

const PREVIEW_ID = -1;
const EDGE = 8;

const hasTimes = (s: CoursesSectionResponse) =>
  (s.meetings || []).some((m) => m.days && m.days !== "TBA" && m.start);

const SectionPreview = ({
  anchor,
  section,
  strm,
  label,
}: {
  anchor: HTMLElement;
  section: CoursesSectionResponse;
  strm: number;
  label: string;
}) => {
  const my = useMyCourses();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    width?: number;
  } | null>(null);
  const entries = useMemo(
    () =>
      my.entries
        .filter((e) => !e.hidden && termOf(e)?.strm === strm)
        .concat({
          id: PREVIEW_ID,
          title: section.code || label,
          sections: [section],
        }),
    [my.entries, section, strm, label]
  );
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = anchor.getBoundingClientRect();
    const table = anchor.closest("table");
    const t = table ? table.getBoundingClientRect() : null;
    const w = Math.min(
      Math.max(t ? t.width : 0, el.offsetWidth),
      window.innerWidth - 2 * EDGE
    );
    const h = el.offsetHeight;
    const below = window.innerHeight - a.bottom - EDGE;
    const above = a.top - EDGE;
    const top =
      below >= h || below >= above
        ? Math.min(a.bottom + 4, window.innerHeight - h - EDGE)
        : a.top - h - 4;
    const left = Math.min(
      Math.max(EDGE, t ? t.left : a.right - w),
      window.innerWidth - w - EDGE
    );
    setPos({ top: Math.max(EDGE, top), left, width: w });
  }, [anchor, entries]);
  return createPortal(
    <div
      ref={ref}
      className="cp-sec-preview"
      role="tooltip"
      style={pos ? pos : { visibility: "hidden" }}
    >
      <p className="cp-sec-preview-term">{strmLabel(strm)}</p>
      <MyTimetable
        compact
        entries={entries}
        highlightId={PREVIEW_ID}
        colorOf={() => 0}
        strm={strm}
        label={label}
      />
    </div>,
    document.body
  );
};

const canHover = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(hover: hover)").matches;

export const SectionToggle = ({
  chosen,
  busy,
  label,
  onClick,
  section,
  strm,
  onPreview,
  select = false,
  tooltip = true,
}: {
  chosen: boolean;
  busy: boolean;
  label: string;
  onClick: () => void;
  section?: CoursesSectionResponse;
  strm?: number;
  onPreview?: (on: boolean) => void;
  select?: boolean;
  tooltip?: boolean;
}) => {
  const addText = `${chosen ? "Remove" : "Add"} ${label} ${
    chosen ? "from" : "to"
  } ${strm ? strmLabel(strm) : "Bookmarks"}`;
  const text = select ? `Choose ${label}` : addText;
  const button = useRef<HTMLButtonElement>(null);
  const [previewing, setPreviewing] = useState(false);
  const previewable =
    !select && !chosen && !!section && !!strm && hasTimes(section);
  const show = () => {
    if (onPreview) onPreview(true);
    else if (canHover()) setPreviewing(true);
  };
  const hide = () => {
    if (onPreview) onPreview(false);
    setPreviewing(false);
  };
  useEffect(() => {
    if (!previewing) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, [previewing]);
  return (
    <>
      <Tooltip
        text={!tooltip || select || previewable || chosen ? undefined : text}
        contents
      >
        <button
          ref={button}
          type="button"
          className={
            chosen ? "cp-sec-toggle cp-sec-toggle--on" : "cp-sec-toggle"
          }
          disabled={busy}
          aria-label={text}
          onClick={() => {
            hide();
            onClick();
          }}
          onMouseEnter={previewable ? show : undefined}
          onMouseLeave={previewable ? hide : undefined}
          onFocus={previewable ? show : undefined}
          onBlur={previewable ? hide : undefined}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            {(chosen || !select) && (
              <path d={chosen ? "M3 8.5l3.2 3.2L13 4.5" : "M8 3v10M3 8h10"} />
            )}
          </svg>
        </button>
      </Tooltip>
      {previewing && previewable && button.current && section && strm && (
        <SectionPreview
          anchor={button.current}
          section={section}
          strm={strm}
          label={label}
        />
      )}
    </>
  );
};

export type SectionRow = CoursesSectionResponse & {
  strm?: number;
  termLabel?: string;
};

export const SectionRows = ({
  rows,
  strm,
  chosen = () => false,
  busy,
  onToggle,
  onPreview,
  select = false,
  tooltip = true,
  mergeCrossListed = false,
}: {
  rows: SectionRow[];
  strm?: number;
  chosen?: (s: SectionRow) => boolean;
  busy?: number | null;
  onToggle: (s: SectionRow) => void;
  onPreview?: (s: SectionRow | null) => void;
  select?: boolean;
  tooltip?: boolean;
  mergeCrossListed?: boolean;
}) => {
  const showCodes = hasMultipleCodes(rows);
  const groups = mergeCrossListed
    ? groupCrossListed(rows)
    : rows.map((r) => [r]);
  return (
    <ul className="cp-tr-offers">
      {groups.map((group) => {
        const s = group.find(chosen) || group[0];
        const merged = group.length > 1;
        return (
          <li key={`${s.strm || strm}-${s.classNbr}`} className="cp-tr-offer">
            <span
              className={merged ? "cp-tr-code cp-tr-code--multi" : "cp-tr-code"}
            >
              {merged
                ? group
                    .map((m) => (m.code || "").replace(/ /g, "\u00a0"))
                    .filter(Boolean)
                    .sort()
                    .join(" / ")
                : s.code}
            </span>
            <span className="cp-tr-offer-facts">
              {[
                s.termLabel,
                `${s.component || ""} ${s.section || ""}`.trim(),
                meetingsText(s.meetings),
                uniqueInstructors([s])
                  .map((i) => i.name)
                  .join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <SectionToggle
              chosen={group.some(chosen)}
              busy={!!busy && group.some((m) => busy === m.classNbr)}
              label={sectionName(s, showCodes && !merged)}
              section={s}
              strm={s.strm || strm}
              onClick={() => onToggle(s)}
              onPreview={onPreview && ((on) => onPreview(on ? s : null))}
              select={select}
              tooltip={tooltip}
            />
          </li>
        );
      })}
    </ul>
  );
};

export const useSectionToggle = (crseID: string, strm?: number) => {
  const my = useMyCourses();
  const [busySection, setBusySection] = useState<number | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);
  const toggleSection = async (classNbr: number) => {
    const chosen = strm ? my.bySection(strm, classNbr) : undefined;
    setBusySection(classNbr);
    setSectionError(null);
    const error = chosen
      ? await my.removeSection(chosen.id || 0, classNbr)
      : await my.add({ crseID, strm, classNbrs: [classNbr] });
    setSectionError(error);
    setBusySection(null);
  };
  return { busySection, sectionError, toggleSection };
};
