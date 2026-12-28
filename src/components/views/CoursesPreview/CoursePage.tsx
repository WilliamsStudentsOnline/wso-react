import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  CoursesCourseFactrakResponse,
  CoursesCourseInSemesterResponse,
  CoursesCourseResponse,
  CoursesInstructorResponse,
  CoursesTermResponse,
} from "wso-api-client/lib/services/types";
import { useAppSelector } from "../../../lib/store";
import { getCurrUser, getWSO } from "../../../lib/authSlice";
import {
  AttributeNames,
  attributeLabel,
  attributePath,
  classFacts,
  codes,
  consentLabel,
  codeDreqs,
  courseDreqs,
  coursePagePath,
  groupCrossListed,
  groupDreqs,
  hasMultipleCodes,
  meetingText,
  sectionName,
  pageScroller,
  termLabelOf,
  uniqueByStrm,
} from "./courseUtils";
import {
  BackButton,
  Block,
  DreqBadges,
  Facts,
  InstructorList,
  OfferedHistory,
  SectionToggle,
  TabBar,
  useSectionToggle,
} from "./CourseParts";
import CatalogText from "./CatalogText";
import CourseRelated from "./CourseRelated";
import CourseReviews from "./CourseReviews";
import { CoursePageSkeleton } from "./Skeletons";
import RatingChip from "./RatingChip";
import TermHeader from "./TermHeader";
import { useMyCourses } from "./MyCourses";
import { useRemembered, useScrollMemory } from "./PageMemory";
import useCourseActions from "./CourseActions";
import { useFactrakAccess } from "./reviewUtils";
import DeficitMessage from "./DeficitMessage";
import { ReviewsUnavailable } from "./useReviewFeed";
import { useLiveEffect, useStickyHeight } from "./hooks";

type Tab = "reviews" | "details" | "related";
const TABS: Array<[Tab, string]> = [
  ["reviews", "Reviews"],
  ["details", "Course details"],
  ["related", "Related"],
];

const academicYear = (spring: number) =>
  `${spring - 1}–${String(spring % 100).padStart(2, "0")}`;
const catalogYears = (first = 0, last = 0) =>
  !first || !last
    ? ""
    : first === last
      ? `${academicYear(first)} catalog`
      : `catalogs ${academicYear(first)} to ${academicYear(last)}`;

type CoursePageProps = {
  crseID: string;
  attributeNames: AttributeNames;
};

const CoursePage = ({ crseID, attributeNames }: CoursePageProps) => {
  const wso = useAppSelector(getWSO);
  const factrakAccess = useFactrakAccess("full");
  const currUser = useAppSelector(getCurrUser);
  const [tab, setTab] = useRemembered<Tab>("tab", "reviews");
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const termParam = Number(params.get("term"));
  const profParam = Number(params.get("prof")) || 0;
  const [reviewProf, setReviewProf] = useState(profParam);

  const [canonical, setCanonical] = useState<CoursesCourseResponse | null>(
    null
  );
  const [canonicalError, setCanonicalError] = useState(false);
  const [detail, setDetail] = useState<CoursesCourseInSemesterResponse | null>(
    null
  );
  const [settledStrm, setSettledStrm] = useState<number>();
  const [reviewsReady, setReviewsReady] = useState(false);
  const [ready, setReady] = useState(false);
  const [score, setScore] = useState<CoursesCourseFactrakResponse>();
  const [relatedOpened, setRelatedOpened] = useState(false);
  const my = useMyCourses();

  useEffect(() => {
    if (tab === "related") setRelatedOpened(true);
  }, [tab]);

  useLiveEffect(
    (live) => {
      setCanonical(null);
      setCanonicalError(false);
      wso.coursesService
        .getCatalogCourse(crseID)
        .then((res) => live() && setCanonical(res.data || null))
        .catch(() => live() && setCanonicalError(true));
    },
    [wso, crseID]
  );

  const history = useMemo(
    () => uniqueByStrm((canonical && canonical.history) || []),
    [canonical]
  );

  const defaultTerm = (
    history.find((h) => h.status !== "cancelled") ||
    history[0] ||
    {}
  ).strm;
  const strm =
    termParam &&
    (history.length === 0 || history.some((h) => h.strm === termParam))
      ? termParam
      : defaultTerm;

  const { busySection, sectionError, toggleSection } = useSectionToggle(
    crseID,
    strm
  );

  useLiveEffect(
    (live) => {
      if (!strm) return;
      Promise.all([
        wso.coursesService
          .getCourseInSemester(strm, crseID)
          .then((res) => res.data || null)
          .catch(() => null),
        wso.coursesService
          .getCourseTermFactrak(strm)
          .then((res) => (res.data || []).find((s) => s.crseID === crseID))
          .catch(() => undefined),
      ]).then(([nextDetail, nextScore]) => {
        if (!live()) return;
        setDetail(nextDetail);
        setScore(nextScore);
        setSettledStrm(strm);
      });
    },
    [wso, crseID, strm]
  );

  const reviewsLoaded = useCallback(() => setReviewsReady(true), []);
  const termReady = !strm || settledStrm === strm;
  useEffect(() => {
    if (canonical && termReady && (reviewsReady || !factrakAccess)) {
      setReady(true);
    }
  }, [canonical, termReady, reviewsReady, factrakAccess]);

  useScrollMemory(crseID);

  useEffect(() => {
    setReviewProf(profParam);
  }, [crseID, profParam]);

  const professors = useMemo(() => {
    const byID = new Map<number, CoursesInstructorResponse>();
    const add = (i: CoursesInstructorResponse) => {
      if (i.userID && !byID.has(i.userID)) byID.set(i.userID, i);
    };
    ((detail && detail.sections) || []).forEach((s) =>
      (s.instructors || []).forEach(add)
    );
    history.forEach((h) => (h.instructors || []).forEach(add));
    ((canonical && canonical.professors) || []).forEach(add);
    return Array.from(byID.values());
  }, [detail, history, canonical]);

  const pickTerm = (next?: number) => {
    if (next)
      navigate(coursePagePath(crseID, next), {
        replace: true,
        state: location.state,
      });
  };

  const { pageRef, stickyRef } = useStickyHeight();
  const keepPinned = useRef(false);
  const chooseTab = (next: Tab) => {
    const sticky = stickyRef.current;
    const scroller = pageScroller();
    keepPinned.current =
      !!sticky &&
      scroller.scrollTop > 0 &&
      sticky.getBoundingClientRect().top <=
        scroller.getBoundingClientRect().top + 1;
    setTab(next);
  };
  useLayoutEffect(() => {
    if (!keepPinned.current) return;
    keepPinned.current = false;
    const sticky = stickyRef.current;
    const panel = document.getElementById(`cp-tabpanel-${tab}`);
    if (!sticky || !panel) return;
    pageScroller().scrollTop +=
      panel.getBoundingClientRect().top - sticky.getBoundingClientRect().bottom;
  }, [tab]);

  const actions = useCourseActions({
    crseID,
    title: (detail && detail.title) || (canonical && canonical.title) || "",
    mine: { strm, sections: detail ? detail.sections : [] },
    active: true,
  });

  if (canonicalError && !detail) {
    return (
      <div className="cp-page">
        <BackButton />
        <p className="cp-placeholder">Couldn&apos;t find that course.</p>
      </div>
    );
  }

  const title = (detail && detail.title) || (canonical && canonical.title);
  const missing = !!strm && termReady && !detail;
  const codeList = codes(detail || canonical || {});
  const dreqs = detail ? courseDreqs(detail) : [];
  const termLabel =
    (detail && detail.term && detail.term.label) || termLabelOf(history, strm);
  const sections = (detail && detail.sections) || [];
  const showCodes = hasMultipleCodes(sections);
  const sectionGroups = groupCrossListed(sections);
  const allCodes = sections.map((s) => s.code || "").filter(Boolean);
  const termOptions: CoursesTermResponse[] = history.map((h) => ({
    strm: h.strm,
    label: h.label,
  }));

  return (
    <div className="cp-page" ref={pageRef}>
      {!ready && <BackButton />}
      {!ready && <CoursePageSkeleton />}
      <div className="cp-page-grid" hidden={!ready}>
        <div className="cp-page-main cp-cat">
          <div className="cp-page-sticky" ref={stickyRef}>
            <BackButton />
            <div className="cp-cat-head">
              {codeList.length > 0 && (
                <p className="cp-page-codes">{codeList.join(" / ")}</p>
              )}
              <h2 className="cp-page-title">{title}</h2>
              <div className="cp-page-tags">
                {termLabel && <span className="cp-page-term">{termLabel}</span>}
                {score && <RatingChip score={score} />}
                <DreqBadges dreqs={dreqs} />
                {detail && detail.status === "cancelled" && (
                  <em className="cp-badge cp-badge--muted">cancelled</em>
                )}
                <span className="cp-page-actions">{actions.buttons}</span>
              </div>
            </div>

            <TabBar
              label="Course sections"
              tabs={TABS.map(([key, label]) => ({ key, label }))}
              active={tab}
              onChange={chooseTab}
              idPrefix="cp-tab"
              panelPrefix="cp-tabpanel"
            />
          </div>

          {actions.panel}

          <div
            className="cp-tabpanel"
            role="tabpanel"
            id="cp-tabpanel-reviews"
            aria-labelledby="cp-tab-reviews"
            hidden={tab !== "reviews"}
          >
            {factrakAccess ? (
              <CourseReviews
                crseID={crseID}
                professors={professors}
                professorID={reviewProf}
                onProfessorChange={setReviewProf}
                onLoaded={reviewsLoaded}
              />
            ) : (
              <div className="cp-reviews cp-cat-section">
                <div className="cp-deficit">
                  <DeficitMessage currUser={currUser} />
                </div>
                <ReviewsUnavailable status="forbidden" />
              </div>
            )}
          </div>
          <div
            className="cp-tabpanel"
            role="tabpanel"
            id="cp-tabpanel-details"
            aria-labelledby="cp-tab-details"
            hidden={tab !== "details"}
          >
            {missing && (
              <p className="cp-placeholder cp-cat-section">
                No course details for {termLabel || "this semester"}.
              </p>
            )}
            {detail ? (
              <>
                <div className="cp-cat-section">
                  <p className="cp-desc">
                    <CatalogText text={detail.description} />
                  </p>
                  <div className="cp-page-facts">
                    <Facts facts={classFacts(detail)} />
                  </div>
                  <Block
                    label="Requirements/Evaluation"
                    value={detail.requirementsEvaluation}
                  />
                  <Block label="Prerequisites" value={detail.prereqs} />
                  <Block
                    label="Enrollment preferences"
                    value={detail.enrollmentPreferences}
                  />
                  <Block label="Unit notes" value={detail.departmentNotes} />
                  <Block label="Extra info" value={detail.extraInfo} />
                  <Block label="Material fee" value={detail.materialFee} />
                </div>

                {dreqs.length > 0 && (
                  <div className="cp-cat-section">
                    <h4>Distributions</h4>
                    <ul className="cp-dists">
                      {dreqs.map((d) => {
                        const notes = (d.notesKey && detail[d.notesKey]) || "";
                        return (
                          <li key={d.key}>
                            <strong>
                              {(d.merged || [d])
                                .map((m) => attributeNames[m.attr] || m.badge)
                                .join(" or ")}
                            </strong>
                            {notes.trim() && (
                              <p>
                                <span className="cp-dists-label">
                                  {d.notesLabel}:
                                </span>{" "}
                                <CatalogText text={notes} />
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {(detail.attributes || []).length > 0 && (
                  <div className="cp-cat-section">
                    <h4>Attributes</h4>
                    <ul className="cp-attrs">
                      {(detail.attributes || []).map((a) => (
                        <li key={a} title={a}>
                          <Link
                            to={attributePath(a, strm)}
                            state={{ fromList: true }}
                          >
                            {attributeLabel(a, attributeNames)}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              canonical && (
                <div className="cp-cat-section">
                  <p className="cp-desc">
                    <CatalogText text={canonical.description} />
                  </p>
                </div>
              )
            )}
          </div>
          <div
            className="cp-tabpanel"
            role="tabpanel"
            id="cp-tabpanel-related"
            aria-labelledby="cp-tab-related"
            hidden={tab !== "related"}
          >
            {relatedOpened && termReady && (
              <CourseRelated
                key={`${crseID}:${strm}`}
                crseID={crseID}
                strm={strm}
                attributeNames={attributeNames}
              />
            )}
          </div>
        </div>

        <div className="cp-page-side">
          {termOptions.length > 0 && (
            <div className="cp-side-block cp-side-term">
              <TermHeader
                terms={termOptions}
                strm={strm || null}
                onChange={pickTerm}
                compact
              />
            </div>
          )}

          {sections.length > 0 && (
            <div className="cp-side-block">
              <ul className="cp-sections">
                {sectionGroups.map((group) => {
                  const chosen =
                    strm &&
                    group.find(
                      (m) => m.classNbr && my.bySection(strm, m.classNbr)
                    );
                  const s = chosen || group[0];
                  const groupCodes = group
                    .map((m) => m.code || "")
                    .filter(Boolean)
                    .sort();
                  const merged = groupCodes.length > 1;
                  return (
                    <li
                      key={s.classNbr}
                      className={
                        s.status === "cancelled"
                          ? "cp-section cp-section--cancelled"
                          : "cp-section"
                      }
                    >
                      <div className="cp-section-head">
                        <strong>
                          {s.component} {s.section}
                        </strong>
                        <span className="cp-subtle">
                          {merged
                            ? groupCodes.join(" / ")
                            : `Class# ${s.classNbr}${
                                showCodes && s.code ? `, ${s.code}` : ""
                              }`}
                        </span>
                        {showCodes && detail && (
                          <span className="cp-sec-dreq">
                            <DreqBadges
                              dreqs={
                                merged
                                  ? groupDreqs(detail, groupCodes, allCodes)
                                  : codeDreqs(detail, s.code)
                              }
                            />
                          </span>
                        )}
                        {s.status === "cancelled" && (
                          <em className="cp-badge cp-badge--muted">
                            cancelled
                          </em>
                        )}
                        {strm && s.classNbr && s.status !== "cancelled" && (
                          <SectionToggle
                            chosen={!!chosen}
                            busy={group.some((m) => busySection === m.classNbr)}
                            label={sectionName(s, showCodes && !merged)}
                            section={s}
                            strm={strm}
                            onClick={() => toggleSection(s.classNbr || 0)}
                          />
                        )}
                      </div>
                      {(s.meetings || []).length ? (
                        (s.meetings || []).map((m, i) => (
                          // eslint-disable-next-line react/no-array-index-key
                          <div key={i} className="cp-section-line">
                            {meetingText(m)}
                            {m.facility && (
                              <span className="cp-subtle">
                                {" "}
                                in {m.facility}
                              </span>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="cp-section-line">TBA</div>
                      )}
                      {(s.instructors || []).length > 0 && (
                        <div className="cp-section-line">
                          <InstructorList instructors={s.instructors} />
                        </div>
                      )}
                      <div className="cp-section-line cp-subtle">
                        {[
                          s.enrollmentLimit != null &&
                            `Limit ${s.enrollmentLimit}`,
                          consentLabel(s.consent),
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {sectionError && (
                <p className="cp-sec-note" role="alert">
                  {sectionError}
                </p>
              )}
            </div>
          )}

          {history.length > 0 && (
            <div className="cp-side-block">
              <h4>Offered</h4>
              <OfferedHistory
                history={history}
                strm={strm}
                onPick={(h) => pickTerm(h.strm)}
              />
            </div>
          )}

          {canonical && (canonical.listings || []).length > 0 && (
            <div className="cp-side-block">
              <h4>Listings</h4>
              <ul className="cp-listings">
                {(canonical.listings || []).map((l) => (
                  <li key={l.code}>
                    {l.code}{" "}
                    <span className="cp-subtle">
                      {catalogYears(l.firstValidYear, l.lastValidYear)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CoursePage;
