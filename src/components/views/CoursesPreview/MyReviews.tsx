import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  CoursesMyReviewResponse,
  CoursesReviewSectionRef,
  CoursesSectionResponse,
  ModelsFactrakSurvey,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import {
  canReviewTerm,
  coursePagePath,
  pickableSections,
  professorPath,
  uniqueByStrm,
} from "./courseUtils";
import { Collapse } from "./Collapse";
import Dialog from "./Dialog";
import { useMyCourses } from "./MyCourses";
import ReviewCard from "./ReviewCard";
import ReviewForm from "./ReviewForm";
import { useFactrakAccess } from "./reviewUtils";
import { apiErrorText } from "./apiErrors";
import { TextSkeleton } from "./Skeletons";
import { useLiveEffect } from "./hooks";
import { SectionRow, SectionRows } from "./CourseParts";

type Review = CoursesMyReviewResponse;
type Panel = "edit" | "delete" | null;

const FLASH_MS = 2000;

const dateText = (iso?: string) => {
  const d = iso ? new Date(iso) : undefined;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "";
};

const TermOffers = ({
  crseID,
  initialStrm,
  linkedNbr,
  busy,
  onLink,
}: {
  crseID: string;
  initialStrm?: number;
  linkedNbr?: number;
  busy: number | null;
  onLink: (strm: number, classNbr: number) => void;
}) => {
  const wso = useAppSelector(getWSO);
  const [terms, setTerms] = useState<Array<{ strm: number; label: string }>>();
  const [strm, setStrm] = useState<number>();
  const [sections, setSections] = useState<CoursesSectionResponse[]>();

  useLiveEffect(
    (live) => {
      setTerms(undefined);
      setStrm(undefined);
      wso.coursesService
        .getCatalogCourse(crseID)
        .then((res) => {
          if (!live()) return;
          const list = uniqueByStrm(
            ((res.data && res.data.history) || []).filter(
              (h) => h.status !== "cancelled" && canReviewTerm(h.strm)
            )
          ).map((h) => ({
            strm: h.strm || 0,
            label: h.label || String(h.strm),
          }));
          setTerms(list);
          const start = list.find((t) => t.strm === initialStrm) || list[0];
          if (start) setStrm(start.strm);
        })
        .catch(() => live() && setTerms([]));
    },
    [wso, crseID, initialStrm]
  );

  useLiveEffect(
    (live) => {
      setSections(undefined);
      if (!strm) return;
      wso.coursesService
        .getCourseInSemester(strm, crseID)
        .then((res) => {
          if (!live()) return;
          setSections(pickableSections(res.data && res.data.sections));
        })
        .catch(() => live() && setSections([]));
    },
    [wso, crseID, strm]
  );

  return (
    <div className="cp-rv-picker">
      <label className="cp-rf-field cp-rf-field--block">
        <span className="cp-rf-label">Semester</span>
        <select
          value={strm || ""}
          disabled={!terms || terms.length === 0}
          onChange={(e) => setStrm(Number(e.target.value) || undefined)}
        >
          {!terms && <option value="">Loading…</option>}
          {terms && terms.length === 0 && (
            <option value="">No past semesters</option>
          )}
          {(terms || []).map((t) => (
            <option key={t.strm} value={t.strm}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      {sections && sections.length === 0 && (
        <p className="cp-subtle">No sections that semester.</p>
      )}
      {sections && sections.length > 0 && strm && (
        <SectionRows
          rows={sections}
          strm={strm}
          chosen={(s) => !!linkedNbr && s.classNbr === linkedNbr}
          busy={busy}
          onToggle={(s) => onLink(strm, s.classNbr || 0)}
        />
      )}
    </div>
  );
};

const LinkDialog = ({
  review,
  crseID,
  subtitle,
  onLinked,
  onClose,
}: {
  review: Review;
  crseID?: string;
  subtitle: string;
  onLinked: (updated?: Review) => void;
  onClose: () => void;
}) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const linked = review.linked as CoursesReviewSectionRef | undefined;
  const suggestions = (
    (review.suggestions || []) as CoursesReviewSectionRef[]
  ).filter((s) => canReviewTerm(s.strm));
  const [other, setOther] = useState(suggestions.length === 0);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const link = async (strm: number, classNbr: number) => {
    if (!strm || !classNbr || !review.id) return;
    setBusy(classNbr);
    setError(null);
    try {
      const res = await wso.coursesService.linkMyReview(review.id, {
        strm,
        classNbr,
      });
      my.refresh();
      onLinked(res.data);
    } catch (e) {
      setError(apiErrorText(e, "Couldn't link the review."));
      setBusy(null);
    }
  };

  return (
    <Dialog title="Which section was it?" subtitle={subtitle} onClose={onClose}>
      <div className="cp-rv-dialog">
        {suggestions.length > 0 && (
          <SectionRows
            rows={suggestions as SectionRow[]}
            chosen={(s) => !!linked && s.classNbr === linked.classNbr}
            busy={busy}
            onToggle={(s) => link(s.strm || 0, s.classNbr || 0)}
          />
        )}
        {crseID && !other && (
          <button
            type="button"
            className="cp-link cp-rv-other"
            onClick={() => setOther(true)}
          >
            A different semester or section
          </button>
        )}
        {crseID && other && (
          <TermOffers
            crseID={crseID}
            initialStrm={linked && linked.strm}
            linkedNbr={linked && linked.classNbr}
            busy={busy}
            onLink={link}
          />
        )}
        {!crseID && (
          <p className="cp-subtle">This review isn&apos;t tied to a course.</p>
        )}
        {error && (
          <p className="cp-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
};

const ReviewItem = ({
  review,
  flash,
  autoEdit,
  onChanged,
  onDeleted,
}: {
  review: Review;
  flash: boolean;
  autoEdit: boolean;
  onChanged: (updated: Review) => void;
  onDeleted: (id: number) => void;
}) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const [panel, setPanel] = useState<Panel>(null);
  const [linking, setLinking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const linked = review.linked as CoursesReviewSectionRef | undefined;
  const date = dateText(review.createdTime);
  const semester = (linked && linked.termLabel) || review.semester;
  const crseID = review.crseID || (linked && linked.crseID);
  const courseTo = crseID
    ? coursePagePath(crseID, linked && linked.strm)
    : undefined;
  const suggested = (
    (review.suggestions || []) as CoursesReviewSectionRef[]
  )[0];
  const linkCrseID = crseID || (suggested && suggested.crseID);
  const courseText = [
    review.course,
    linked && linked.title
      ? linked.title
      : (review.suggestions || [])[0] && (review.suggestions || [])[0].title,
  ]
    .filter(Boolean)
    .join(" ");
  const [survey, setSurvey] = useState<ModelsFactrakSurvey | null>(null);
  const toggle = async (next: Panel) => {
    setNote(null);
    setError(null);
    if (panel === next) {
      setPanel(null);
      return;
    }
    if (next === "edit" && review.id) {
      setBusy(true);
      try {
        setSurvey((await wso.factrakService.getSurvey(review.id)).data || null);
      } catch (e) {
        setError(apiErrorText(e, "Couldn't load your review."));
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    setPanel(next);
  };
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  useEffect(() => {
    if (!autoEdit) return;
    toggleRef.current("edit");
    const el = document.getElementById(`cp-rv-${review.id}`);
    if (el) el.scrollIntoView({ block: "center" });
  }, [autoEdit, review.id]);

  const remove = async () => {
    if (!review.id) return;
    setBusy(true);
    setError(null);
    try {
      await wso.factrakService.deleteSurvey(review.id);
    } catch (e) {
      setError(apiErrorText(e, "Couldn't delete the review."));
      setBusy(false);
      return;
    }
    onDeleted(review.id);
    my.refresh();
  };

  return (
    <ReviewCard
      id={review.id ? `cp-rv-${review.id}` : undefined}
      flash={flash}
      title={courseText}
      titleTo={courseTo}
      date={date}
      sub={
        <>
          {review.professorID ? (
            <Link
              className="cp-prof"
              to={professorPath(review.professorID)}
              state={{ fromList: true }}
            >
              {review.professor}
            </Link>
          ) : (
            <span>{review.professor}</span>
          )}
          {linked ? (
            <button
              type="button"
              className="cp-rv-term"
              aria-haspopup="dialog"
              aria-label={`${semester || "Unknown semester"}: change the linked section`}
              onClick={() => setLinking(true)}
            >
              {semester || "Unknown semester"}
            </button>
          ) : (
            <>
              {semester && <span>{semester}</span>}
              <button
                type="button"
                className="cp-link"
                aria-haspopup="dialog"
                onClick={() => setLinking(true)}
              >
                Link to section
              </button>
            </>
          )}
        </>
      }
      comment={review.comment}
      recommend={review.wouldRecommendCourse}
      takeAgain={review.wouldTakeAnother}
      actions={
        <>
          <button
            type="button"
            className="cp-link"
            disabled={busy}
            onClick={() => toggle("edit")}
          >
            Edit
          </button>
          <button
            type="button"
            className="cp-link"
            onClick={() => toggle("delete")}
          >
            Delete
          </button>
        </>
      }
    >
      {note && (
        <p className="cp-error cp-error--ok" role="status">
          {note}
        </p>
      )}
      {linking && (
        <LinkDialog
          review={review}
          crseID={linkCrseID}
          subtitle={courseText}
          onClose={() => setLinking(false)}
          onLinked={(updated) => {
            if (updated) onChanged(updated);
            setLinking(false);
          }}
        />
      )}
      {panel === "edit" && !!review.id && survey && (
        <Dialog
          title={`Edit review of ${courseText}`}
          subtitle={semester || undefined}
          onClose={() => setPanel(null)}
        >
          <ReviewForm
            heading={false}
            edit={{ surveyID: review.id || 0, survey }}
            title={[review.course, review.professor].filter(Boolean).join(", ")}
            onCancel={() => setPanel(null)}
            onDone={(message) => {
              setPanel(null);
              setNote(message);
            }}
          />
        </Dialog>
      )}
      <Collapse open={panel === "delete"}>
        <div className="cp-rv-panel">
          <p>Delete this review? This can&apos;t be undone.</p>
          {error && (
            <p className="cp-error" role="alert">
              {error}
            </p>
          )}
          <div className="cp-rf-actions">
            <button
              type="button"
              className="cp-rf-submit"
              disabled={busy}
              onClick={remove}
            >
              {busy ? "Deleting…" : "Delete review"}
            </button>
            <button
              type="button"
              className="cp-link"
              onClick={() => toggle("delete")}
            >
              Cancel
            </button>
          </div>
        </div>
      </Collapse>
    </ReviewCard>
  );
};

const MyReviews = () => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const factrak = useFactrakAccess();
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [flash, setFlash] = useState<number | null>(null);
  const [params, setParams] = useSearchParams();
  const [editID, setEditID] = useState<number | null>(null);
  useEffect(() => {
    const wanted = params.get("editReview");
    if (!wanted) return;
    setEditID(Number(wanted) || null);
    const next = new URLSearchParams(params);
    next.delete("editReview");
    setParams(next, { replace: true });
  }, [params, setParams]);
  const { focusReview, showReview } = my;

  useLiveEffect(
    (live) => {
      if (!factrak) return;
      wso.coursesService
        .listMyReviews()
        .then((res) => {
          if (!live()) return;
          setReviews(res.data || []);
          setFailed(false);
        })
        .catch(() => live() && setFailed(true));
    },
    [wso, factrak, my.reviewsStamp]
  );

  useEffect(() => {
    if (focusReview === null || reviews === null) return;
    showReview(null);
    const el = document.getElementById(`cp-rv-${focusReview}`);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    setFlash(focusReview);
  }, [focusReview, reviews, showReview]);

  useEffect(() => {
    if (flash === null) return undefined;
    const timer = window.setTimeout(() => setFlash(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flash]);

  if (!factrak) return null;
  return (
    <section className="cp-mine-section">
      <h3 className="cp-dept-h">Your reviews</h3>
      {reviews === null && !failed && <TextSkeleton lines={5} />}
      {failed && reviews === null && (
        <p className="cp-placeholder">Couldn&apos;t load your reviews.</p>
      )}
      {reviews && reviews.length === 0 && (
        <p className="cp-subtle">
          You haven&apos;t written any reviews yet. Use the pencil on a course
          in a semester&apos;s list to write one.
        </p>
      )}
      {reviews && reviews.length > 0 && (
        <ul className="cp-rv-list">
          {reviews.map((r) => (
            <ReviewItem
              key={r.id}
              review={r}
              flash={flash === r.id}
              autoEdit={editID === r.id}
              onChanged={(updated) =>
                setReviews((prev) =>
                  (prev || []).map((x) => (x.id === updated.id ? updated : x))
                )
              }
              onDeleted={(id) =>
                setReviews((prev) => (prev || []).filter((x) => x.id !== id))
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
};

export default MyReviews;
