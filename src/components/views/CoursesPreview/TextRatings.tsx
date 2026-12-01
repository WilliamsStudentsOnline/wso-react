// React imports
import React from "react";
import { ModelsFactrakSurveyAvgRatings } from "wso-api-client/lib/services/types";
import { ratingWord } from "./reviewUtils";

const TextRatings = ({
  ratings,
  general = false,
}: {
  ratings: ModelsFactrakSurveyAvgRatings | undefined;
  general?: boolean;
}) => {
  if (!ratings) return null;
  // Generates the crowdsourced opinion on the professor's courses' workload
  const courseWorkload = () => {
    if (!ratings.numCourseWorkload || !ratings.avgCourseWorkload) return null;
    return (
      <li>
        The course workloads are&nbsp;
        <u>{ratingWord("courseWorkload", ratings.avgCourseWorkload)}</u>
        &nbsp;when compared to other courses ({ratings.numCourseWorkload}
        &nbsp;surveys).
      </li>
    );
  };

  // Generates the crowdsourced opinion on how stimulating the professor's courses are.
  const courseStimulating = () => {
    if (!ratings.numCourseStimulating || !ratings.avgCourseStimulating)
      return null;

    return (
      <li>
        The courses taught are&nbsp;
        <u>{ratingWord("courseStimulating", ratings.avgCourseStimulating)}</u>
        &nbsp;when compared to other courses ({ratings.numCourseStimulating}
        &nbsp;surveys).
      </li>
    );
  };

  // Generates the crowdsourced opinion on how approachable the professor is.
  const profApproachability = () => {
    if (!ratings.avgApproachability) return null;

    return (
      <li>
        The professor is&nbsp;
        <u>{ratingWord("approachability", ratings.avgApproachability)}</u>
        &nbsp;(
        {ratings.numApproachability}
        &nbsp;surveys).
      </li>
    );
  };

  // Generates the crowdsourced opinion on how good the professor is at lecturing.
  const profLecture = () => {
    if (!ratings.numLeadLecture || !ratings.avgLeadLecture) return null;
    return (
      <li>
        The professor is&nbsp;
        <u>{ratingWord("leadLecture", ratings.avgLeadLecture)}</u>
        &nbsp;at lecturing ({ratings.numLeadLecture}
        &nbsp;surveys).
      </li>
    );
  };

  // Generates the crowdsourced opinion on how good the professor is at supporting mental health.
  const profMentalHealth = () => {
    if (!ratings.numMentalHealthSupport || !ratings.avgMentalHealthSupport)
      return null;
    return (
      <li>
        The professor is&nbsp;
        <u>
          {ratingWord("mentalHealthSupport", ratings.avgMentalHealthSupport)}
        </u>
        &nbsp;at supporting student mental health (
        {ratings.numMentalHealthSupport}
        &nbsp;surveys).
      </li>
    );
  };

  // Generates the crowdsourced opinion on how helpful the professor is.
  const profHelpful = () => {
    if (!ratings.numOutsideHelpfulness || !ratings.avgOutsideHelpfulness)
      return null;
    return (
      <li>
        The professor is&nbsp;
        <u>{ratingWord("outsideHelpfulness", ratings.avgOutsideHelpfulness)}</u>
        &nbsp;outside of class ({ratings.numOutsideHelpfulness}
        &nbsp;surveys).
      </li>
    );
  };

  const wouldTakeAnother = () => {
    if (!ratings.numWouldTakeAnother || !ratings.avgWouldTakeAnother)
      return null;

    return (
      <li>
        <u>{`${Math.round(ratings.avgWouldTakeAnother * 100)}%`}</u>
        {` out of ${
          ratings.numWouldTakeAnother
        } would take another course with ${
          general ? "their professors." : "this professor."
        }`}
      </li>
    );
  };

  const wouldRecommendCourse = () => {
    if (!ratings.numWouldRecommendCourse || !ratings.avgWouldRecommendCourse)
      return null;
    return (
      <li>
        <u>{`${Math.round(ratings.avgWouldRecommendCourse * 100)}%`}</u>
        {` out of ${ratings.numWouldRecommendCourse} recommend this ${
          general ? "course" : "professor's courses"
        } to a friend.`}
      </li>
    );
  };

  return (
    <div>
      <h4>Survey Statistics</h4>
      <ul>
        {wouldTakeAnother()}
        {wouldRecommendCourse()}
        {courseWorkload()}
        {courseStimulating()}
        {profApproachability()}
        {profLecture()}
        {profHelpful()}
        {profMentalHealth()}
      </ul>
    </div>
  );
};

export default TextRatings;
