import React from "react";
import { useNavigate } from "react-router";
import {
  CoursesMyReviewResponse,
  CoursesReviewSectionRef,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import {
  coursePagePath,
  coursesPath,
  postedDate,
  professorPath,
} from "./courseUtils";
import { useLiveEffect } from "./hooks";
import { useMyCourses } from "./MyCourses";
import ReviewCard from "./ReviewCard";
import { useFactrakAccess } from "./reviewUtils";

export const useMyReviews = (): CoursesMyReviewResponse[] => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const factrak = useFactrakAccess();
  const [reviews, setReviews] = React.useState<CoursesMyReviewResponse[]>([]);
  useLiveEffect(
    (live) => {
      if (!factrak) return;
      wso.coursesService
        .listMyReviews()
        .then((res) => live() && setReviews(res.data || []))
        .catch(() => undefined);
    },
    [wso, factrak, my.reviewsStamp, my.entries]
  );
  return reviews;
};

const MyReviewSection = ({
  reviews,
  titleOf,
}: {
  reviews: CoursesMyReviewResponse[];
  titleOf: "professor" | "course";
}) => {
  const navigate = useNavigate();
  if (reviews.length === 0) return null;
  return (
    <div className="cp-cat-section cp-my-review">
      <h4>{reviews.length > 1 ? "Your reviews" : "Your review"}</h4>
      <ul className="cp-review-list">
        {reviews.map((r) => {
          const linked = r.linked as CoursesReviewSectionRef | undefined;
          const crseID = r.crseID || (linked && linked.crseID);
          const byProf = titleOf === "professor";
          return (
            <ReviewCard
              key={r.id}
              title={
                (byProf
                  ? r.professor
                  : [r.course, linked && linked.title]
                      .filter(Boolean)
                      .join(" ")) || ""
              }
              titleTo={
                (byProf
                  ? r.professorID && professorPath(r.professorID)
                  : crseID && coursePagePath(crseID, linked && linked.strm)) ||
                undefined
              }
              date={postedDate(r.createdTime)}
              sub={(linked && linked.termLabel) || r.semester}
              comment={r.comment}
              recommend={r.wouldRecommendCourse}
              takeAgain={r.wouldTakeAnother}
              actions={
                <button
                  type="button"
                  className="cp-link"
                  onClick={() => navigate(`${coursesPath}?editReview=${r.id}`)}
                >
                  Edit
                </button>
              }
            />
          );
        })}
      </ul>
    </div>
  );
};

export default MyReviewSection;
