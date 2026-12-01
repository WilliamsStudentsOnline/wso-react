import React, { useCallback, useEffect } from "react";
import { useNavigate } from "react-router";
import { ModelsFactrakSurvey } from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser, getWSO } from "../../../lib/authSlice";
import FactrakDeficitMessage from "../Factrak/FactrakUtils";
import {
  coursesPath,
  postedDate,
  subjectCode,
  reviewCoursePath,
  reviewTerm,
} from "./courseUtils";
import { useFactrakAccess } from "./reviewUtils";
import MyReviewSection, { useMyReviews } from "./MyReviewSection";
import ReviewCard, { AgreeButtons, FlagButton } from "./ReviewCard";
import {
  BlurredReviews,
  ReviewFeed,
  ReviewsUnavailable,
  usePagedReviews,
} from "./useReviewFeed";

type ProfessorReviewsProps = {
  profID: number;
  crseID: string;
  classLabel?: string;
  onClearClass: () => void;
  onLoaded?: () => void;
};

const courseTitle = (r: ModelsFactrakSurvey) => {
  const area = r.course && r.course.areaOfStudy;
  const code = r.course
    ? [
        area && area.abbreviation && subjectCode(area.abbreviation),
        r.course.number,
      ]
        .filter(Boolean)
        .join(" ")
    : "";
  const title = r.canonicalCourse && r.canonicalCourse.title;
  return [code, title].filter(Boolean).join(" ") || "Course";
};

const ProfessorReview = ({ review: r }: { review: ModelsFactrakSurvey }) => {
  const navigate = useNavigate();
  const currUser = useAppSelector(getCurrUser);
  const own = !!currUser && currUser.id === r.userID;
  return (
    <ReviewCard
      title={courseTitle(r)}
      titleTo={reviewCoursePath(r)}
      date={postedDate(r.createdTime)}
      sub={reviewTerm(r)}
      comment={r.comment}
      recommend={r.wouldRecommendCourse}
      takeAgain={r.wouldTakeAnother}
      actions={
        own ? (
          <button
            type="button"
            className="cp-link"
            onClick={() => navigate(`${coursesPath}?editReview=${r.id}`)}
          >
            Edit
          </button>
        ) : (
          <>
            <AgreeButtons survey={r} />
            <FlagButton surveyID={r.id} flagged={!!r.flagged} />
          </>
        )
      }
    />
  );
};

const ProfessorReviews = ({
  profID,
  crseID,
  classLabel,
  onClearClass,
  onLoaded,
}: ProfessorReviewsProps) => {
  const wso = useAppSelector(getWSO);
  const currUser = useAppSelector(getCurrUser);
  const fullAccess = useFactrakAccess("full");

  const fetchPage = useCallback(
    (page: { limit: number; offset: number }) =>
      wso.coursesService.listCourseProfessorReviews(profID, {
        crseID: crseID || undefined,
        ...page,
      }),
    [wso, profID, crseID]
  );
  const feed = usePagedReviews(fetchPage, profID, fullAccess);
  const myReviews = useMyReviews();
  const mine = myReviews.filter(
    (r) => r.professorID === profID && (!crseID || r.crseID === crseID)
  );
  const mineIDs = new Set(mine.map((r) => r.id || 0));

  const settled = !fullAccess || (feed.fetched && !feed.loading);
  useEffect(() => {
    if (settled && onLoaded) onLoaded();
  }, [settled, onLoaded]);

  const body = () => {
    if (!fullAccess) {
      return <BlurredReviews />;
    }
    if (feed.status !== "ok")
      return <ReviewsUnavailable status={feed.status} />;
    return (
      <ReviewFeed
        feed={feed}
        empty={crseID ? "No reviews for this course yet." : "No reviews yet."}
        mismatch={`filed under ${
          crseID ? "this course's code" : "courses"
        } we couldn't match to their teaching`}
        renderReview={(r) => <ProfessorReview key={r.id} review={r} />}
        hide={mineIDs}
      />
    );
  };

  return (
    <>
      <MyReviewSection reviews={mine} titleOf="course" />
      <div className="cp-cat-section cp-reviews">
        <div className="cp-reviews-head">
          <h4>Factrak reviews{classLabel ? ` for ${classLabel}` : ""}</h4>
          {crseID && (
            <button type="button" className="cp-link" onClick={onClearClass}>
              Show all courses
            </button>
          )}
        </div>
        <div className="cp-deficit">
          <FactrakDeficitMessage currUser={currUser} />
        </div>
        {body()}
      </div>
    </>
  );
};

export default ProfessorReviews;
