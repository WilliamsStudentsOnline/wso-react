import React, { useEffect, useState } from "react";
import {
  CoursesSectionResponse,
  ModelsFactrakSurvey,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import { canReviewTerm, strmLabel, mainSections } from "./courseUtils";
import { apiErrorText } from "./apiErrors";
import { useMyCourses } from "./MyCourses";
import Dialog from "./Dialog";
import ReviewForm from "./ReviewForm";
import Tooltip from "./Tooltip";
import { NO_FACTRAK, NOT_STARTED, useFactrakAccess } from "./reviewUtils";

type ActionTerm = {
  strm?: number;
  sections?: CoursesSectionResponse[];
};

const useCourseActions = ({
  crseID,
  title,
  mine,
  active,
}: {
  crseID: string;
  title?: string;
  mine?: ActionTerm;
  active: boolean;
}) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const entry = mine && crseID ? my.find(crseID, mine.strm) : undefined;
  const saved = crseID ? my.entries.filter((e) => e.crseID === crseID) : [];
  const reviewed = saved.some((e) => e.hasReview);
  const bookmark = crseID ? my.find(crseID) : undefined;

  const factrak = useFactrakAccess();
  const reviewStrm = mine && crseID ? mine.strm : undefined;
  const [reviewing, setReviewing] = useState(false);
  const [posted, setPosted] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    surveyID: number;
    survey: ModelsFactrakSurvey;
    title: string;
  } | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);
  let reviewHint = "Review this course";
  if (!factrak) reviewHint = NO_FACTRAK;
  else if (reviewed) reviewHint = "Edit your review";
  else if (!reviewStrm)
    reviewHint = "Add this course to a semester to review it";
  else if (!canReviewTerm(reviewStrm)) reviewHint = NOT_STARTED;
  const canReview = reviewHint === "Review this course";
  const canEdit = factrak && reviewed;
  const openSections = mainSections(
    ((mine && mine.sections) || []).filter(
      (s) => s.status !== "cancelled" && s.classNbr
    )
  );
  const chosen = mainSections((entry && entry.sections) || []);
  const chosenNbrs = chosen.map((s) => s.classNbr).filter(Boolean);
  const candidates = [
    ...openSections,
    ...chosen.filter(
      (s) => !openSections.some((l) => l.classNbr === s.classNbr)
    ),
  ];
  let reviewNbr: number | undefined;
  if (chosenNbrs.length === 1) [reviewNbr] = chosenNbrs as number[];
  else if (openSections.length === 1) reviewNbr = openSections[0].classNbr;
  const reviewSections = chosenNbrs.length > 1 ? candidates : openSections;

  useEffect(() => {
    if (!active) setReviewing(false);
  }, [active]);
  useEffect(() => {
    setReviewing(false);
  }, [reviewStrm]);
  useEffect(() => {
    if (!posted) return undefined;
    const timer = window.setTimeout(() => setPosted(null), 5000);
    return () => window.clearTimeout(timer);
  }, [posted]);
  const toggleReview = async () => {
    setPosted(null);
    if (reviewing || !canEdit) {
      setReviewing(!reviewing);
      return;
    }
    setLoadingEdit(true);
    setNote(null);
    try {
      const mineReviews = (await wso.coursesService.listMyReviews()).data || [];
      const ofCourse = mineReviews.filter((r) => r.crseID === crseID);
      const review =
        ofCourse.find(
          (r) =>
            (r.linked as { strm?: number } | undefined)?.strm === reviewStrm
        ) || ofCourse[0];
      if (!review || !review.id) throw new Error("Couldn't find your review.");
      const survey = (await wso.factrakService.getSurvey(review.id)).data;
      if (!survey) throw new Error("Couldn't load your review.");
      setEditing({
        surveyID: review.id,
        survey,
        title: [review.course, review.professor].filter(Boolean).join(", "),
      });
      setReviewing(true);
    } catch (e) {
      setNote(apiErrorText(e, "Couldn't load your review."));
    }
    setLoadingEdit(false);
  };

  const toggleBookmark = async () => {
    if (!mine || !crseID) return;
    setBusy(true);
    setNote(null);
    setNote(
      bookmark ? await my.remove(bookmark.id || 0) : await my.add({ crseID })
    );
    setBusy(false);
  };
  const bookmarkLabel = bookmark ? "Remove from Bookmarks" : "Add to Bookmarks";

  const buttons = (
    <>
      <Tooltip text={bookmarkLabel} contents>
        <button
          type="button"
          className={
            bookmark ? "cp-row-action cp-row-action--on" : "cp-row-action"
          }
          disabled={!mine || !crseID || busy}
          aria-label={bookmarkLabel}
          aria-pressed={!!bookmark}
          onClick={toggleBookmark}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M4 2.5h8v11l-4-2.8-4 2.8z"
              fill={bookmark ? "currentColor" : "none"}
            />
          </svg>
        </button>
      </Tooltip>
      <Tooltip text={reviewHint} contents>
        <button
          type="button"
          className={
            reviewing || reviewed
              ? "cp-row-action cp-row-action--on"
              : "cp-row-action"
          }
          disabled={!(canReview || canEdit) || loadingEdit}
          aria-label={reviewHint}
          aria-expanded={canReview || canEdit ? reviewing : undefined}
          onClick={toggleReview}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M11 2.5l2.5 2.5L5.5 13H3v-2.5z"
              fill={reviewed ? "currentColor" : "none"}
            />
          </svg>
        </button>
      </Tooltip>
    </>
  );

  const panel = (
    <>
      {active && note && (
        <p className="cp-error" role="alert">
          {note}
        </p>
      )}
      {active && posted && (
        <p className="cp-error cp-error--ok" role="status">
          {posted}
        </p>
      )}
      {active &&
        reviewing &&
        (canEdit ? !!editing : canReview && !!reviewStrm) && (
          <Dialog
            title={`${canEdit ? "Edit review of" : "Review"} ${
              (canEdit && editing && editing.title) || title
            }`}
            subtitle={
              !canEdit && reviewStrm ? strmLabel(reviewStrm) : undefined
            }
            onClose={() => setReviewing(false)}
          >
            {canEdit && editing && (
              <ReviewForm
                heading={false}
                edit={editing}
                title={editing.title || title}
                onCancel={() => setReviewing(false)}
                onDone={(message) => {
                  setReviewing(false);
                  setPosted(message);
                }}
              />
            )}
            {!canEdit && reviewStrm && (
              <ReviewForm
                heading={false}
                strm={reviewStrm}
                sections={reviewSections}
                classNbr={reviewNbr}
                title={title}
                onCancel={() => setReviewing(false)}
                onDone={(message) => {
                  setReviewing(false);
                  setPosted(message);
                }}
              />
            )}
          </Dialog>
        )}
    </>
  );

  return { buttons, panel };
};

export default useCourseActions;
