import React, { ReactNode } from "react";
import { RATING_WORDS as WORDS } from "./reviewUtils";

type StripQuestion = {
  question?: string;
  percent?: boolean;
  value?: number;
  count?: number;
  department?: number[];
};
type StripStats = { questions?: StripQuestion[] };

const LABELS: Record<string, string> = {
  wouldRecommendCourse: "Would recommend",
  wouldTakeAnother: "Would take another course",
  courseWorkload: "Workload",
  courseStimulating: "Stimulating",
  approachability: "Approachable",
  leadLecture: "Lecturing",
  promoteDiscussion: "Promotes discussion",
  outsideHelpfulness: "Helpful outside class",
  mentalHealthSupport: "Mental health support",
};
const ORDER = Object.keys(LABELS);

const pos = (q: StripQuestion, v: number) => {
  const [lo, hi] = q.percent ? [0, 100] : [1, 7];
  return Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
};
const REST: Record<string, string> = {
  wouldRecommendCourse: "would recommend",
  wouldTakeAnother: "would take another course",
  courseWorkload: "workload",
  courseStimulating: "",
  approachability: "",
  leadLecture: "at lecturing",
  promoteDiscussion: "at promoting discussion",
  outsideHelpfulness: "outside class",
  mentalHealthSupport: "at supporting mental health",
};

const capitalize = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

const phrase = (q: StripQuestion, v: number) => {
  const key = q.question || "";
  if (q.percent) return { lead: `${Math.round(v)}%`, rest: REST[key] || "" };
  const words = WORDS[key];
  if (!words) return { lead: v.toFixed(1), rest: LABELS[key] || key };
  const word = words[Math.min(6, Math.max(0, Math.round(v) - 1))];
  // "normal" alone is unclear without the question
  const rest =
    key === "courseStimulating" && word === "normal"
      ? "stimulation"
      : REST[key] || "";
  return { lead: capitalize(word), rest };
};

export const stripQuestions = (stats: StripStats | undefined) =>
  ((stats && stats.questions) || [])
    .filter((q) => q.value != null && (q.count || 0) > 0)
    .sort(
      (a, b) =>
        ORDER.indexOf(a.question || "") - ORDER.indexOf(b.question || "")
    );

const RatingStrips = ({
  stats,
  name,
  peers,
  heading,
}: {
  stats: StripStats | undefined;
  name: string;
  peers?: string;
  heading?: ReactNode;
}) => {
  const qs = stripQuestions(stats);
  if (!stats || qs.length === 0) return null;

  const legend = (
    <p className="cp-strip-legend">
      {peers && (
        <span>
          <i className="cp-strip-key-dot" />
          {peers}
        </span>
      )}
      <span>
        <b className="cp-strip-key-me" />
        {name}
      </span>
    </p>
  );

  return (
    <div className="cp-strips">
      {heading ? (
        <div className="cp-strip-top">
          {heading}
          {legend}
        </div>
      ) : (
        legend
      )}
      {qs.map((q) => {
        const n = q.count || 0;
        const { lead, rest } = phrase(q, q.value || 0);
        const dots = (q.department || []).map((v, i) => ({
          v,
          id: `${q.question}-${i}`,
        }));
        return (
          <div className="cp-strip" key={q.question}>
            <span className="cp-strip-label">
              <b>{lead}</b>
              {rest && ` ${rest}`} ({n})
            </span>
            <div className="cp-strip-chart">
              <div className="cp-strip-track">
                {dots.map((d) => (
                  <i
                    key={d.id}
                    className="cp-strip-dot"
                    style={{ left: `${pos(q, d.v)}%` }}
                  />
                ))}
                <b
                  className="cp-strip-me"
                  style={{ left: `${pos(q, q.value || 0)}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default RatingStrips;
