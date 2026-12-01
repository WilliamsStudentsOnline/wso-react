import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  CoursesCourseHistoryEntry,
  CoursesInstructorResponse,
} from "wso-api-client/lib/services/types";
import { coursesPath, Dreq, professorPath } from "./courseUtils";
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
