import React, { useCallback } from "react";
import { Link } from "react-router";
import { ModelsFactrakSurvey } from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser, getWSO } from "../../../lib/authSlice";
import {
  postedDate,
  professorPath,
  reviewCoursePath,
  reviewTerm,
} from "./courseUtils";
import DeficitMessage from "./DeficitMessage";
import { courseTitle } from "./ProfessorReviews";
import ReviewCard, { AgreeButtons, FlagButton } from "./ReviewCard";
import { useFactrakAccess } from "./reviewUtils";
import {
  BlurredReviews,
  ReviewFeed,
  ReviewsUnavailable,
  usePagedReviews,
} from "./useReviewFeed";

const RecentReview = ({ review: r }: { review: ModelsFactrakSurvey }) => (
  <ReviewCard
    title={courseTitle(r)}
    titleTo={reviewCoursePath(r)}
    date={postedDate(r.createdTime)}
    sub={
      <>
        {r.professorID ? (
          <Link
            className="cp-prof"
            to={professorPath(r.professorID)}
            state={{ fromList: true }}
          >
            {(r.professor && r.professor.name) || "Professor"}
          </Link>
        ) : (
          <span>Unknown professor</span>
        )}
        {reviewTerm(r) && <span>{reviewTerm(r)}</span>}
      </>
    }
    comment={r.comment}
    recommend={r.wouldRecommendCourse}
    takeAgain={r.wouldTakeAnother}
    actions={
      <>
        <AgreeButtons survey={r} />
        <FlagButton surveyID={r.id} flagged={!!r.flagged} />
      </>
    }
  />
);

const RecentReviews = () => {
  const wso = useAppSelector(getWSO);
  const currUser = useAppSelector(getCurrUser);
  const fullAccess = useFactrakAccess("full");
  const fetchPage = useCallback(
    (page: { limit: number; offset: number }) =>
      wso.coursesService.listRecentReviews(page),
    [wso]
  );
  const feed = usePagedReviews(fetchPage, "recent", fullAccess);

  const mismatched = new Set(
    feed.reviews
      .filter((r) => r.courseLinkVerificationSource === "mismatch")
      .map((r) => r.id || 0)
  );

  const body = () => {
    if (!fullAccess) return <BlurredReviews />;
    if (feed.status !== "ok")
      return <ReviewsUnavailable status={feed.status} />;
    return (
      <ReviewFeed
        feed={feed}
        empty="No reviews yet."
        mismatch=""
        renderReview={(r) => <RecentReview key={r.id} review={r} />}
        hide={mismatched}
      />
    );
  };

  return (
    <div className="cp-cat-section cp-reviews">
      <h4>Recent reviews</h4>
      <div className="cp-deficit">
        <DeficitMessage currUser={currUser} />
      </div>
      {body()}
    </div>
  );
};

export default RecentReviews;
