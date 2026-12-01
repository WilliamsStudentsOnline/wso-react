import React, { useEffect, useMemo, useState } from "react";
import {
  CoursesProfessorCourseResponse,
  CoursesSectionResponse,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import {
  canReviewTerm,
  codes,
  pickableSections,
  mainSections,
} from "./courseUtils";
import { termOf, useMyCourses } from "./MyCourses";
import Dialog from "./Dialog";
import ReviewForm from "./ReviewForm";
import { useFactrakAccess } from "./reviewUtils";
import { useLiveEffect } from "./hooks";
import { useMyReviews } from "./MyReviewSection";

type Props = {
  profID: number;
  courses: CoursesProfessorCourseResponse[];
};

const ProfessorReviewStart = ({ profID, courses }: Props) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const factrak = useFactrakAccess();
  const [open, setOpen] = useState(false);
  const [posted, setPosted] = useState<string | null>(null);
  const [crseID, setCrseID] = useState("");
  const [strm, setStrm] = useState<number>();
  const [sections, setSections] = useState<CoursesSectionResponse[] | null>(
    null
  );

  const started = (c: CoursesProfessorCourseResponse) =>
    (c.terms || []).filter((t) => canReviewTerm(t.strm));
  const mine = useMemo(() => {
    const set = new Set<string>();
    my.entries.forEach((e) => {
      const t = termOf(e);
      const taught = (e.sections || []).some((s) =>
        (s.instructors || []).some((i) => i.userID === profID)
      );
      if (t && taught) set.add(`${e.crseID}:${t.strm}`);
    });
    return set;
  }, [my.entries, profID]);
  const myReviews = useMyReviews();
  const reviewed = new Set(
    myReviews.filter((r) => r.professorID === profID).map((r) => r.crseID)
  );
  const options = courses
    .filter((c) => c.crseID && started(c).length > 0)
    .map((c) => ({
      course: c,
      inMine: started(c).some((t) => mine.has(`${c.crseID}:${t.strm}`)),
      done: reviewed.has(c.crseID),
    }))
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) || Number(b.inMine) - Number(a.inMine)
    );
  const available = options.filter((o) => !o.done);
  const course = options.find((o) => o.course.crseID === crseID);
  const termChoices = course
    ? started(course.course).sort((a, b) => (b.strm || 0) - (a.strm || 0))
    : [];

  const defaultTerm = (c?: CoursesProfessorCourseResponse) => {
    if (!c) return undefined;
    const terms = started(c);
    const inMine = terms.find((t) => mine.has(`${c.crseID}:${t.strm}`));
    return (
      (inMine && inMine.strm) ||
      Math.max(0, ...terms.map((t) => t.strm || 0)) ||
      undefined
    );
  };
  const pickCourse = (id: string) => {
    setCrseID(id);
    setStrm(defaultTerm(options.find((o) => o.course.crseID === id)?.course));
  };

  useEffect(() => {
    if (!open || crseID || available.length === 0) return;
    pickCourse(available[0].course.crseID || "");
  });

  const [loadingSections, setLoadingSections] = useState(false);
  useLiveEffect(
    (live) => {
      if (!open || !crseID || !strm) return;
      setLoadingSections(true);
      wso.coursesService
        .getCourseInSemester(strm, crseID)
        .then((res) => {
          if (!live()) return;
          const offered = pickableSections(res.data && res.data.sections);
          const taught = offered.filter((s) =>
            (s.instructors || []).some((i) => i.userID === profID)
          );
          setSections(mainSections(taught.length ? taught : offered));
        })
        .catch(() => live() && setSections([]))
        .then(() => live() && setLoadingSections(false));
    },
    [wso, open, crseID, strm, profID]
  );

  const label = course ? codes(course.course).join(" / ") : "";
  const title = [label, course && course.course.title]
    .filter(Boolean)
    .join(" ");

  if (!factrak || available.length === 0) return null;

  return (
    <>
      <button
        type="button"
        className="cp-prof-fb"
        disabled={open && sections === null}
        onClick={() => {
          setPosted(null);
          setOpen(true);
        }}
      >
        Review this professor
      </button>
      {posted && (
        <span className="cp-subtle" role="status">
          {" "}
          {posted}
        </span>
      )}
      {open && sections !== null && (
        <Dialog
          title="Review this professor"
          onClose={() => {
            setOpen(false);
            setSections(null);
          }}
        >
          <div className="cp-rf-picks">
            <label className="cp-rf-field">
              <span className="cp-rf-label">Course</span>
              <select
                value={crseID}
                onChange={(e) => pickCourse(e.target.value)}
              >
                {options.map(({ course: c, inMine, done }) => (
                  <option key={c.crseID} value={c.crseID} disabled={done}>
                    {[codes(c).join(" / "), c.title].filter(Boolean).join(" ")}
                    {done
                      ? " (already reviewed)"
                      : inMine
                        ? " (in your courses)"
                        : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="cp-rf-field">
              <span className="cp-rf-label">Semester</span>
              <select
                value={strm || ""}
                onChange={(e) => setStrm(Number(e.target.value) || undefined)}
              >
                {termChoices.map((t) => (
                  <option key={t.strm} value={t.strm}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {sections && sections.length === 0 && (
            <p className="cp-subtle">
              No sections of this course that semester.
            </p>
          )}
          {sections && sections.length > 0 && strm && (
            <div className={loadingSections ? "cp-stale" : undefined}>
              <ReviewForm
                key={`${crseID}:${strm}`}
                heading={false}
                strm={strm}
                sections={sections}
                classNbr={
                  sections.length === 1 ? sections[0].classNbr : undefined
                }
                title={title}
                onCancel={() => {
                  setOpen(false);
                  setSections(null);
                }}
                onDone={(message) => {
                  setOpen(false);
                  setSections(null);
                  setPosted(message);
                }}
              />
            </div>
          )}
        </Dialog>
      )}
    </>
  );
};

export default ProfessorReviewStart;
