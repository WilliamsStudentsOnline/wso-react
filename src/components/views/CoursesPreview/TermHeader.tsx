import React from "react";
import { CoursesTermResponse } from "wso-api-client/lib/services/types";

export const ALL_TERMS = 0;
const ALL_LABEL = "All-time";

type TermHeaderProps = {
  terms: CoursesTermResponse[];
  strm: number | null;
  onChange: (strm: number) => void;
  compact?: boolean;
  inline?: boolean;
  allOption?: boolean;
};

const TermHeader = ({
  terms,
  strm,
  onChange,
  compact = false,
  inline = false,
  allOption = false,
}: TermHeaderProps) => {
  const isAll = allOption && strm === ALL_TERMS;
  const i = terms.findIndex((t) => t.strm === strm);
  const term = i >= 0 ? terms[i] : undefined;
  const allStep = { strm: ALL_TERMS, label: ALL_LABEL };
  let older: { strm?: number; label?: string } | undefined;
  let newer: { strm?: number; label?: string } | undefined;
  if (isAll) older = terms[0];
  else if (i >= 0) older = terms[i + 1];
  if (i > 0) newer = terms[i - 1];
  else if (i === 0 && allOption) newer = allStep;

  const step = (to?: { strm?: number }) => {
    if (to && to.strm !== undefined) onChange(to.strm);
  };

  return (
    <div
      className={
        // eslint-disable-next-line no-nested-ternary
        inline
          ? "cp-term cp-term--inline"
          : compact
            ? "cp-term cp-term--compact"
            : "cp-term"
      }
    >
      <button
        type="button"
        className="cp-term-step"
        disabled={!older}
        aria-label={
          older ? `Previous semester: ${older.label}` : "Previous semester"
        }
        onClick={() => step(older)}
      >
        <span aria-hidden="true">‹</span>
      </button>
      <div className="cp-term-pick">
        <h2 className="cp-term-label" aria-hidden="true">
          <span
            className={
              term && term.current
                ? "cp-term-name cp-term-name--current"
                : "cp-term-name"
            }
          >
            {/* eslint-disable-next-line no-nested-ternary */}
            {isAll ? ALL_LABEL : term ? term.label : "Loading…"}
          </span>
          <span className="cp-term-caret">▾</span>
        </h2>
        <select
          aria-label="Semester"
          value={isAll ? ALL_TERMS : strm || ""}
          onChange={(e) => onChange(Number(e.target.value))}
        >
          {allOption && <option value={ALL_TERMS}>{ALL_LABEL}</option>}
          {terms.map((t) => (
            <option key={t.strm} value={t.strm}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="cp-term-step"
        disabled={!newer}
        aria-label={newer ? `Next semester: ${newer.label}` : "Next semester"}
        onClick={() => step(newer)}
      >
        <span aria-hidden="true">›</span>
      </button>
    </div>
  );
};

export default TermHeader;
