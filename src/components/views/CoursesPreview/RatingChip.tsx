import React from "react";
import { CoursesCourseFactrakResponse } from "wso-api-client/lib/services/types";

export type FactrakScores = Record<string, CoursesCourseFactrakResponse>;

const pct = (yes = 0, n = 0) => Math.round((100 * yes) / n);

const RatingChip = ({ score }: { score?: CoursesCourseFactrakResponse }) => {
  if (!score || !score.reviews) return null;
  const current = (score.currentReviews || 0) > 0;
  const n = current ? score.currentReviews || 0 : score.reviews;
  const yes = current ? score.currentRecommends : score.recommends;
  const value = pct(yes, n);
  const tone = value >= 80 ? "high" : value >= 60 ? "mid" : "low";
  return (
    <span className={`cp-rating cp-rating--${tone}`}>
      <strong>{value}%</strong>
      <span className="cp-rating-n">({n})</span>
    </span>
  );
};

export default RatingChip;
