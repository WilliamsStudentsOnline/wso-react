import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";
import { ProfilePhoto } from "../../ui";
import {
  CoursesProfessorCourseResponse,
  CoursesAreaResponse,
  CoursesCourseStatsResponse,
  CoursesProfessorResponse,
  CoursesProfessorStatsResponse,
  CoursesTermResponse,
  ModelsFactrakSurveyAvgRatings,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import TextRatings from "./TextRatings";
import { ProfessorPageSkeleton } from "./Skeletons";
import {
  codes,
  coursePagePath,
  firstCode,
  hasRatings,
  lastTaught,
} from "./courseUtils";
import { BackButton } from "./CourseParts";
import ProfessorReviews from "./ProfessorReviews";
import ProfessorReviewStart from "./ProfessorReviewStart";
import RatingStrips, { stripQuestions } from "./RatingStrips";
import { useScrollMemory } from "./PageMemory";
import { isForbidden } from "./apiErrors";
import { useLiveEffect, useStickyHeight } from "./hooks";
import { useFactrakAccess } from "./reviewUtils";

export const professorFlag = (p: {
  atWilliams?: boolean;
  teachingThisYear?: boolean;
}) => {
  if (p.atWilliams === false) return "No longer at Williams";
  if (p.teachingThisYear === false) return "Not teaching this year";
  return "";
};

const CourseItem = ({
  course: c,
  currentStrm,
}: {
  course: CoursesProfessorCourseResponse;
  currentStrm?: number;
}) => {
  const last = lastTaught(c);
  let when = last.label ? `Last taught ${last.label}` : "";
  if (currentStrm && last.strm && last.strm >= currentStrm) when = "";
  return (
    <li className="cp-prof-course">
      <Link
        className="cp-prof-course-link"
        to={c.crseID ? coursePagePath(c.crseID, last.strm) : "#"}
        state={{ fromList: true }}
      >
        <span className="cp-prof-course-codes">{codes(c).join(" / ")}</span>
        <span className="cp-prof-course-title">{c.title}</span>
      </Link>
      {when && <div className="cp-subtle">{when}</div>}
    </li>
  );
};

type ProfessorPageProps = {
  profID: number;
  terms: CoursesTermResponse[];
  areas: CoursesAreaResponse[];
  onDepartment: (abbrev: string) => void;
};

const ProfessorPage = ({
  profID,
  terms,
  areas,
  onDepartment,
}: ProfessorPageProps) => {
  const wso = useAppSelector(getWSO);
  const fullAccess = useFactrakAccess("full");
  useScrollMemory(profID);

  const [prof, setProf] = useState<CoursesProfessorResponse | null>(null);
  const [profError, setProfError] = useState(false);
  const [photo, setPhoto] = useState<string | null>();
  const [crseID, setCrseID] = useState("");
  const [ratings, setRatings] = useState<ModelsFactrakSurveyAvgRatings>();
  const [ratingsState, setRatingsState] = useState<
    "loading" | "ok" | "forbidden" | "error"
  >("loading");
  const [ratingsBusy, setRatingsBusy] = useState(false);
  const ratingsFor = useRef(profID);
  const [stats, setStats] = useState<CoursesProfessorStatsResponse>();
  const [classStats, setClassStats] = useState<{
    crseID: string;
    stats?: CoursesCourseStatsResponse;
    soleProfessor?: boolean;
  }>();
  const shownStats = useRef<CoursesProfessorStatsResponse | undefined>(
    undefined
  );
  const [statsSettled, setStatsSettled] = useState(false);
  const [reviewsReady, setReviewsReady] = useState(false);
  const [ready, setReady] = useState(false);
  const { pageRef, stickyRef } = useStickyHeight(ready);

  useLiveEffect(
    (live) => {
      setStats(undefined);
      setStatsSettled(false);
      wso.coursesService
        .getCourseProfessorStats(profID)
        .then((res) => live() && setStats(res.data))
        .catch(() => undefined)
        .then(() => live() && setStatsSettled(true));
    },
    [wso, profID]
  );

  useLiveEffect(
    (live) => {
      setProf(null);
      setProfError(false);
      setCrseID("");
      wso.coursesService
        .getCourseProfessor(profID)
        .then((res) => {
          if (!live()) return;
          if (res.data) setProf(res.data);
          else setProfError(true);
        })
        .catch(() => live() && setProfError(true));
    },
    [wso, profID]
  );

  const unixID = prof && prof.unixID;
  useLiveEffect(
    (live) => {
      if (!unixID) {
        setPhoto(null);
        return undefined;
      }
      let url: string | undefined;
      setPhoto(undefined);
      wso.userService
        .getUserLargePhoto(unixID)
        .then((blob) => {
          if (!live()) return;
          url = URL.createObjectURL(blob);
          setPhoto(url);
        })
        .catch(() => live() && setPhoto(null));
      return () => {
        if (url) URL.revokeObjectURL(url);
      };
    },
    [wso, unixID]
  );

  useLiveEffect(
    (live) => {
      if (!fullAccess) {
        setRatingsState("forbidden");
        return;
      }
      if (ratingsFor.current !== profID) {
        ratingsFor.current = profID;
        setRatings(undefined);
        setRatingsState("loading");
      }
      setRatingsBusy(true);
      wso.coursesService
        .getCourseProfessorRatings(profID, { crseID: crseID || undefined })
        .then((res) => {
          if (!live()) return;
          setRatings(res.data);
          setRatingsState("ok");
        })
        .catch((e) => {
          if (!live()) return;
          setRatingsState(isForbidden(e) ? "forbidden" : "error");
        })
        .then(() => live() && setRatingsBusy(false));
    },
    [wso, profID, crseID, fullAccess]
  );

  useLiveEffect(
    (live) => {
      if (!crseID) return;
      Promise.all([
        wso.coursesService.getCatalogCourseStats(crseID, {
          professorID: profID,
        }),
        wso.coursesService.getCatalogCourse(crseID),
      ])
        .then(([statsRes, courseRes]) => {
          if (!live()) return;
          const course = courseRes.data;
          const ids = new Set<number>();
          ((course && course.history) || []).forEach((h) =>
            (h.instructors || []).forEach((i) => i.userID && ids.add(i.userID))
          );
          ((course && course.professors) || []).forEach(
            (i) => i.userID && ids.add(i.userID)
          );
          ids.delete(profID);
          if (ids.size > 0) {
            setClassStats({ crseID, stats: statsRes.data });
            return undefined;
          }
          // sole professor: compare the course with its department instead
          return wso.coursesService
            .getCatalogCourseStats(crseID, {})
            .then((res) => {
              if (live())
                setClassStats({
                  crseID,
                  stats: res.data,
                  soleProfessor: true,
                });
            });
        })
        .catch(() => live() && setClassStats({ crseID }));
    },
    [wso, profID, crseID]
  );

  const reviewsLoaded = useCallback(() => setReviewsReady(true), []);
  useEffect(() => {
    if (prof && ratingsState !== "loading" && statsSettled && reviewsReady) {
      setReady(true);
    }
  }, [prof, ratingsState, statsSettled, reviewsReady]);

  const current = terms.find((t) => t.current);
  const currentStrm = current && current.strm;
  const courses = useMemo(() => (prof && prof.courses) || [], [prof]);
  const reviewed = courses.filter((c) => (c.reviews || 0) > 0);
  const termsOf = (c: CoursesProfessorCourseResponse) =>
    (c.terms || []).map((t) => t.strm || 0);
  const nowTeaching = currentStrm
    ? courses.filter((c) => termsOf(c).includes(currentStrm))
    : [];
  const upcoming = currentStrm
    ? courses.filter(
        (c) =>
          !nowTeaching.includes(c) &&
          termsOf(c).some((strm) => strm > currentStrm)
      )
    : [];
  const upcomingTerms = Array.from(
    new Map(
      upcoming
        .flatMap((c) => c.terms || [])
        .filter((t) => (t.strm || 0) > (currentStrm || 0))
        .map((t) => [t.strm || 0, t.label || ""] as [number, string])
    )
  ).sort((a, b) => a[0] - b[0]);
  const past = courses.filter(
    (c) => !nowTeaching.includes(c) && !upcoming.includes(c)
  );
  const currentLabel = current && current.label;
  const picked = courses.find((c) => c.crseID === crseID);
  const pickedLabel = picked ? firstCode(picked) || picked.title : undefined;

  if (profError) {
    return (
      <div className="cp-page">
        <BackButton />
        <p className="cp-placeholder">Couldn&apos;t find that professor.</p>
      </div>
    );
  }

  const classPending =
    !!crseID && (!classStats || classStats.crseID !== crseID);
  let stripStats: CoursesProfessorStatsResponse | undefined = stats;
  if (crseID) {
    if (classPending || !classStats) stripStats = shownStats.current;
    else stripStats = classStats.stats;
  }
  if (!classPending) shownStats.current = stripStats;
  const showStrips =
    ratingsState === "ok" && stripQuestions(stripStats).length > 0;
  const statsDept = ((stats && stats.department) || "").trim();
  const soleCourse =
    !!crseID && !classPending && !!classStats && !!classStats.soleProfessor;
  const courseDept = (
    (soleCourse &&
      classStats &&
      classStats.stats &&
      classStats.stats.department) ||
    ""
  ).trim();
  const flag = prof ? professorFlag(prof) : "";
  const deptName = ((prof && prof.department) || "").trim();
  const deptArea = areas.find(
    (a) => (a.name || "").toLowerCase() === deptName.toLowerCase()
  );

  return (
    <div className="cp-page cp-prof-page" ref={pageRef}>
      {!ready && <BackButton />}
      {!ready && <ProfessorPageSkeleton />}
      <div hidden={!ready}>
        <div className="cp-page-sticky cp-dept-sticky" ref={stickyRef}>
          <BackButton />
          <h2 className="cp-page-title">{prof && prof.name}</h2>
        </div>
        <div className="cp-prof-head">
          <div className="cp-prof-photo">
            <ProfilePhoto src={photo} width="100%" height="100%" />
          </div>
          <div className="cp-prof-id">
            {prof && (
              <>
                {prof.title && <p className="cp-prof-title">{prof.title}</p>}
                <p className="cp-prof-dept">
                  {deptArea && deptArea.abbreviation ? (
                    <button
                      type="button"
                      className="cp-link"
                      onClick={() => onDepartment(deptArea.abbreviation || "")}
                    >
                      {deptName}
                    </button>
                  ) : (
                    deptName
                  )}
                  {prof.office && (
                    <span className="cp-prof-office">
                      Office: {prof.office}
                    </span>
                  )}
                </p>
                {flag && (
                  <p className="cp-prof-flag">
                    <em
                      className={`cp-badge ${
                        prof.atWilliams === false
                          ? "cp-badge--muted"
                          : "cp-badge--note"
                      }`}
                    >
                      {flag}
                    </em>
                  </p>
                )}
                <div className="cp-prof-actions">
                  <ProfessorReviewStart profID={profID} courses={courses} />
                  {prof.atWilliams !== false && (
                    <Link
                      className="cp-prof-fb"
                      to={`/facebook/users/${profID}`}
                    >
                      Facebook profile
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="cp-page-grid">
          <div className="cp-page-main">
            <div className="cp-cat-section">
              <div className="cp-reviews-head">
                <h4>Factrak ratings</h4>
                {reviewed.length > 0 && ratingsState !== "forbidden" && (
                  <label className="cp-field cp-field--inline">
                    <span>Course</span>
                    <select
                      value={crseID}
                      onChange={(e) => setCrseID(e.target.value)}
                    >
                      <option value="">All courses</option>
                      {reviewed.map((c) => (
                        <option key={c.crseID} value={c.crseID}>
                          {`${firstCode(c)} ${c.title} (${c.reviews})`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {ratingsState === "ok" &&
                !showStrips &&
                (hasRatings(ratings) ? (
                  <div
                    className={
                      ratingsBusy
                        ? "cp-legacy-ratings cp-stale"
                        : "cp-legacy-ratings"
                    }
                  >
                    <TextRatings ratings={ratings} />
                  </div>
                ) : (
                  <p className="cp-placeholder">
                    {crseID
                      ? "No ratings for this course yet."
                      : "No ratings yet."}
                  </p>
                ))}
              {ratingsState === "forbidden" && (
                <p className="cp-placeholder">
                  Factrak access needed to see ratings.{" "}
                  <Link to="/factrak/policy">See the Factrak policy</Link>
                </p>
              )}
              {ratingsState === "error" && (
                <p className="cp-placeholder">Couldn&apos;t load ratings.</p>
              )}
              {showStrips && (
                <div
                  className={
                    ratingsBusy || classPending ? "cp-stale" : undefined
                  }
                >
                  <RatingStrips
                    stats={stripStats}
                    name={
                      soleCourse
                        ? pickedLabel || "this course"
                        : (prof && prof.name) || ""
                    }
                    peers={
                      soleCourse
                        ? `other ${courseDept ? `${courseDept} ` : ""}courses`
                        : crseID
                          ? `other professors teaching ${pickedLabel || "this course"}`
                          : `other ${statsDept ? `${statsDept} ` : ""}professors`
                    }
                  />
                </div>
              )}
            </div>

            <ProfessorReviews
              profID={profID}
              crseID={crseID}
              classLabel={pickedLabel}
              onClearClass={() => setCrseID("")}
              onLoaded={reviewsLoaded}
            />
          </div>

          <div className="cp-page-side">
            {nowTeaching.length > 0 && (
              <div className="cp-side-block">
                <h4>Teaching this semester</h4>
                {currentLabel && <p className="cp-subtle">{currentLabel}</p>}
                <ul className="cp-prof-courses">
                  {nowTeaching.map((c) => (
                    <CourseItem
                      key={c.crseID}
                      course={c}
                      currentStrm={currentStrm}
                    />
                  ))}
                </ul>
              </div>
            )}
            {upcoming.length > 0 && (
              <div className="cp-side-block">
                <h4>Coming up</h4>
                {upcomingTerms.map(([strm, label]) => (
                  <React.Fragment key={strm}>
                    <p className="cp-subtle">{label}</p>
                    <ul className="cp-prof-courses">
                      {upcoming
                        .filter((c) => termsOf(c).includes(strm))
                        .map((c) => (
                          <CourseItem
                            key={c.crseID}
                            course={c}
                            currentStrm={currentStrm}
                          />
                        ))}
                    </ul>
                  </React.Fragment>
                ))}
              </div>
            )}
            {past.length > 0 && (
              <div className="cp-side-block">
                <h4>
                  {nowTeaching.length || upcoming.length
                    ? "Previously taught"
                    : "Courses taught"}
                </h4>
                <ul className="cp-prof-courses">
                  {past.map((c) => (
                    <CourseItem
                      key={c.crseID}
                      course={c}
                      currentStrm={currentStrm}
                    />
                  ))}
                </ul>
              </div>
            )}
            {prof && courses.length === 0 && (
              <div className="cp-side-block">
                <h4>Courses taught</h4>
                <p className="cp-subtle">No courses in our data.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfessorPage;
