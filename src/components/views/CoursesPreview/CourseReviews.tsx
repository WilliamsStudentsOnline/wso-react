import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CoursesCourseStatsResponse,
  CoursesInstructorResponse,
  ModelsFactrakSurvey,
  ModelsFactrakSurveyAvgRatings,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import FactrakRatings from "../Factrak/FactrakRatings";
import {
  hasRatings,
  postedDate,
  professorPath,
  reviewTerm,
} from "./courseUtils";
import { StripsSkeleton, TextSkeleton } from "./Skeletons";
import RatingStrips, { stripQuestions } from "./RatingStrips";
import ReviewCard, { AgreeButtons, FlagButton } from "./ReviewCard";
import { useLiveEffect } from "./hooks";
import MyReviewSection, { useMyReviews } from "./MyReviewSection";
import {
  ReviewFeed,
  ReviewsUnavailable,
  usePagedReviews,
} from "./useReviewFeed";

const Review = ({ review: r }: { review: ModelsFactrakSurvey }) => (
  <ReviewCard
    title={
      r.professorID
        ? (r.professor && r.professor.name) || "Professor"
        : "Unknown professor"
    }
    titleTo={r.professorID ? professorPath(r.professorID) : undefined}
    date={postedDate(r.createdTime)}
    sub={reviewTerm(r)}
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

type CourseReviewsProps = {
  crseID: string;
  professors: CoursesInstructorResponse[];
  professorID: number;
  onProfessorChange: (professorID: number) => void;
  onLoaded?: () => void;
};

const CourseReviews = ({
  crseID,
  professors,
  professorID,
  onProfessorChange,
  onLoaded,
}: CourseReviewsProps) => {
  const wso = useAppSelector(getWSO);
  const [ratings, setRatings] = useState<CoursesCourseStatsResponse>();
  const [ratingsState, setRatingsState] = useState<"loading" | "ok" | "error">(
    "loading"
  );
  const [ratingsBusy, setRatingsBusy] = useState(false);
  const [ratingsProf, setRatingsProf] = useState(0);
  const [soleRatings, setSoleRatings] =
    useState<ModelsFactrakSurveyAvgRatings>();
  const ratingsCourse = useRef(crseID);

  const statsProf = professors.length > 1 ? professorID : 0;
  const soleProf = professors.length === 1 ? professors[0].userID || 0 : 0;
  useLiveEffect(
    (live) => {
      if (soleProf) {
        setRatingsState("loading");
        wso.coursesService
          .getCourseProfessorRatings(soleProf, { crseID })
          .then((res) => {
            if (!live()) return;
            setSoleRatings(res.data);
            setRatingsState("ok");
          })
          .catch(() => live() && setRatingsState("error"));
        return;
      }
      if (ratingsCourse.current !== crseID) {
        ratingsCourse.current = crseID;
        setRatings(undefined);
        setRatingsState("loading");
      }
      setRatingsBusy(true);
      wso.coursesService
        .getCatalogCourseStats(crseID, {
          professorID: statsProf || undefined,
        })
        .then((res) => {
          if (!live()) return;
          setRatings(res.data);
          setRatingsProf(statsProf);
          setRatingsState("ok");
        })
        .catch(() => live() && setRatingsState("error"))
        .then(() => live() && setRatingsBusy(false));
    },
    [wso, crseID, statsProf, soleProf]
  );

  const fetchPage = useCallback(
    (page: { limit: number; offset: number }) =>
      wso.coursesService.listCourseReviews(crseID, {
        professorID: professorID || undefined,
        ...page,
      }),
    [wso, crseID, professorID]
  );
  const feed = usePagedReviews(fetchPage, crseID);
  const { status } = feed;
  const myReviews = useMyReviews();
  const mine = myReviews.filter(
    (r) =>
      r.crseID === crseID && (!professorID || r.professorID === professorID)
  );
  const mineIDs = new Set(mine.map((r) => r.id || 0));

  const settled = ratingsState !== "loading" && !feed.loading;
  useEffect(() => {
    if (settled && onLoaded) onLoaded();
  }, [settled, onLoaded]);

  const selected = ratingsProf
    ? professors.find((p) => p.userID === ratingsProf)
    : undefined;
  const dept = ((ratings && ratings.department) || "").trim();

  return (
    <div className="cp-reviews">
      {professors.length > 0 && status !== "forbidden" && (
        <div className="cp-reviews-head cp-prof-pick">
          {professors.length === 1 ? (
            <span className="on">{professors[0].name}</span>
          ) : (
            [{ userID: 0, name: "All professors" }, ...professors].map((p) => (
              <button
                type="button"
                key={p.userID}
                className={professorID === p.userID ? "on" : undefined}
                aria-pressed={professorID === p.userID}
                onClick={() => onProfessorChange(p.userID || 0)}
              >
                {p.name}
              </button>
            ))
          )}
        </div>
      )}

      {status !== "ok" ? (
        <ReviewsUnavailable status={status} />
      ) : (
        <>
          <MyReviewSection reviews={mine} titleOf="professor" />
          {soleProf > 0 &&
            (ratingsState === "loading" ||
              (ratingsState === "ok" && hasRatings(soleRatings))) && (
              <div className="cp-cat-section">
                <h4>Survey summary</h4>
                {ratingsState === "loading" ? (
                  <TextSkeleton lines={6} />
                ) : (
                  <div className="cp-legacy-ratings">
                    <FactrakRatings ratings={soleRatings} />
                  </div>
                )}
              </div>
            )}
          {!soleProf &&
            ratingsState !== "error" &&
            (ratingsState === "loading" ||
              stripQuestions(ratings).length > 0) && (
              <div className="cp-cat-section">
                {ratingsState === "loading" ? (
                  <StripsSkeleton rows={9} heading={<h4>Survey summary</h4>} />
                ) : (
                  <div className={ratingsBusy ? "cp-stale" : undefined}>
                    <RatingStrips
                      heading={<h4>Survey summary</h4>}
                      stats={ratings}
                      name={selected ? selected.name || "" : "this course"}
                      peers={
                        selected
                          ? "other professors teaching this course"
                          : `other ${dept ? `${dept} ` : ""}courses`
                      }
                    />
                  </div>
                )}
              </div>
            )}
          <div className="cp-cat-section">
            <h4>Reviews</h4>
            <ReviewFeed
              feed={feed}
              empty="No reviews yet."
              mismatch="we couldn't match to a time this professor taught it"
              renderReview={(r) => <Review key={r.id} review={r} />}
              hide={mineIDs}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default CourseReviews;
