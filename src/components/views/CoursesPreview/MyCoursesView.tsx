import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { Link } from "react-router";
import {
  CoursesMyReviewResponse,
  CoursesSectionResponse,
  CoursesTermCourseResponse,
  CoursesTermResponse,
  CoursesTranscriptPreviewResponse,
} from "wso-api-client/lib/services/types";
import {
  canReviewTerm,
  componentName,
  courseDreqs,
  coursePagePath,
  currentTerm,
  firstCode,
  mainSections,
  pickableSections,
  saveSession,
  savedStrm,
  strmLabel,
} from "./courseUtils";
import { DreqBadges, SectionRows, useSectionToggle } from "./CourseParts";
import Dialog from "./Dialog";
import { MyDistributions } from "./Distributions";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import { MyCourse, MyTerm, termOf, useMyCourses } from "./MyCourses";
import ReviewForm from "./ReviewForm";
import { useFactrakAccess } from "./reviewUtils";
import { apiErrorText, errorCode } from "./apiErrors";
import { useLiveEffect, useSessionChoice } from "./hooks";
import MyTimetable from "./MyTimetable";
import {
  exportGoogleCalendar,
  exportICS,
  exportPNG,
  hasTermDates,
} from "./scheduleExport";
import { useMyReviews } from "./MyReviewSection";
import TermHeader from "./TermHeader";
import RowMenu, { RowMenuItem } from "./RowMenu";
import { MineSkeleton } from "./Skeletons";
import Tooltip from "./Tooltip";
import TranscriptImport from "./TranscriptImport";

const UNREADABLE_PDF = 2820;
const PDF_NOTE = "WSO does not process your grades or retain uploaded PDFs.";

const TERM_NAMES: Record<number, string> = {
  1: "Fall",
  2: "Winter",
  3: "Spring",
};

const yearOf = (strm: number) => 1900 + Math.floor(strm / 10);

type Review = CoursesMyReviewResponse;

const reviewsOf = (reviews: Review[], e: MyCourse) => {
  if (!e.crseID || !e.hasReview) return [];
  const t = termOf(e);
  const ofCourse = reviews.filter((r) => r.crseID === e.crseID);
  const ofEntry = ofCourse.filter((r) => {
    const linked = r.linked as { strm?: number } | undefined;
    if (!t) return false;
    return linked ? linked.strm === t.strm : r.semester === t.label;
  });
  return ofEntry.length ? ofEntry : ofCourse;
};

const MyItemMenu = ({
  entry: e,
  reviews,
  onError,
  onChangeSection,
  changing = false,
  onReview,
}: {
  entry: MyCourse;
  reviews: Review[];
  onError: (message: string | null) => void;
  onChangeSection?: () => void;
  changing?: boolean;
  onReview?: () => void;
}) => {
  const my = useMyCourses();
  const wso = useAppSelector(getWSO);
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<string | null>) => {
    setBusy(true);
    onError(null);
    const error = await task();
    onError(error);
    setBusy(false);
  };
  const remove = async () => {
    const code = firstCode(e) || e.title || "this course";
    if (e.hasReview || reviews.length > 0) {
      const what =
        reviews.length > 1
          ? `your ${reviews.length} Factrak reviews`
          : "your Factrak review";
      if (
        !window.confirm(`Removing ${code} will also delete ${what}. Continue?`)
      ) {
        return null;
      }
    }
    for (let i = 0; i < reviews.length; i += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await wso.factrakService.deleteSurvey(reviews[i].id || 0);
      } catch (err) {
        if (i > 0) my.refresh();
        return apiErrorText(err, "Couldn't delete the review.");
      }
    }
    const error = await my.remove(e.id || 0);
    if (reviews.length > 0) my.refresh();
    return error;
  };
  const items: RowMenuItem[] = [];
  if (onReview)
    items.push({ label: "Review", onSelect: onReview, disabled: busy });
  items.push({
    label: e.hidden ? "Show" : "Hide",
    onSelect: () => run(() => my.update(e.id || 0, { hidden: !e.hidden })),
    disabled: busy,
  });
  if (onChangeSection) {
    items.push({
      label: changing ? "Close section change" : "Change section",
      onSelect: onChangeSection,
      disabled: busy,
    });
  }
  if (termOf(e)) {
    items.push({
      label: "Move to Bookmarks",
      onSelect: () =>
        run(async () => {
          if (!my.find(e.crseID || "")) {
            const error = await my.add({ crseID: e.crseID || "" });
            if (error) return error;
          }
          return my.remove(e.id || 0);
        }),
      disabled: busy || !!e.hasReview || reviews.length > 0,
    });
  }
  items.push({ label: "Remove", onSelect: () => run(remove), disabled: busy });
  return <RowMenu label={`Options for ${e.title || "course"}`} items={items} />;
};

const GHOST_ID = -1;

const ghostOf = (e: MyCourse, s: CoursesSectionResponse): MyCourse => ({
  id: GHOST_ID,
  crseID: e.crseID,
  title: s.code || firstCode(e),
  sections: [s],
});

const SectionChange = ({
  entry: e,
  strm,
  onDone,
  onPreview,
}: {
  entry: MyCourse;
  strm: number;
  onDone: () => void;
  onPreview?: (ghost: MyCourse | null) => void;
}) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const [sections, setSections] = useState<CoursesSectionResponse[] | null>(
    null
  );
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useLiveEffect(
    (live) => {
      wso.coursesService
        .getCourseInSemester(strm, e.crseID || "")
        .then((res) => {
          if (!live()) return;
          const list = pickableSections(res.data && res.data.sections, true);
          if (list.length === 0) setError("No sections that semester.");
          else setSections(list);
        })
        .catch(() => live() && setError("Couldn't load the sections."));
    },
    [wso, strm, e.crseID]
  );
  const current = (e.sections || []).find(
    (s) => s.component !== "LAB" && s.classNbr
  );
  const pick = async (classNbr: number) => {
    if (current && current.classNbr === classNbr) {
      onDone();
      return;
    }
    setBusy(classNbr);
    if (onPreview) onPreview(null);
    const labs = (e.sections || [])
      .filter((s) => s.component === "LAB" && s.classNbr)
      .map((s) => s.classNbr || 0);
    const failure = await my.update(e.id || 0, {
      classNbrs: [...labs, classNbr],
    });
    setBusy(null);
    if (failure) setError(failure);
    else onDone();
  };
  return (
    <>
      {sections && (
        <SectionRows
          rows={sections}
          strm={strm}
          chosen={(s) => !!current && s.classNbr === current.classNbr}
          busy={busy}
          onToggle={(s) => pick(s.classNbr || 0)}
          onPreview={onPreview && ((s) => onPreview(s ? ghostOf(e, s) : null))}
          tooltip={false}
        />
      )}
      {error && <p className="cp-tr-note--error">{error}</p>}
    </>
  );
};

type Listing = {
  strm: number;
  course: CoursesTermCourseResponse | null | undefined;
  onPreview: (ghost: MyCourse | null) => void;
};

const BookmarkListing = ({
  entry: e,
  listing: { strm, course, onPreview },
}: {
  entry: MyCourse;
  listing: Listing;
}) => {
  const my = useMyCourses();
  const { busySection, sectionError, toggleSection } = useSectionToggle(
    e.crseID || "",
    strm
  );
  if (!course || my.find(e.crseID || "", strm)) return null;
  const sections = pickableSections(course.sections, true);
  if (sections.length === 0) return null;
  return (
    <>
      <SectionRows
        rows={sections}
        strm={strm}
        busy={busySection}
        onToggle={(s) => {
          onPreview(null);
          toggleSection(s.classNbr || 0);
        }}
        onPreview={(s) => onPreview(s ? ghostOf(e, s) : null)}
        tooltip={false}
        mergeCrossListed
      />
      {sectionError && <p className="cp-tr-note--error">{sectionError}</p>}
    </>
  );
};

const TranscriptLine = ({
  entry: e,
  reviews,
  listing,
  onHover,
  onPreview,
  changing = false,
  onChanging,
}: {
  entry: MyCourse;
  reviews: Review[];
  listing?: Listing;
  onHover?: (id: number | null) => void;
  onPreview?: (ghost: MyCourse | null) => void;
  changing?: boolean;
  onChanging?: (open: boolean) => void;
}) => {
  const term = termOf(e);
  const factrak = useFactrakAccess();
  const my = useMyCourses();
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState<string | null>(null);
  const title = e.title || "";
  const chips = courseDreqs(e).filter((d) => d.kind === "div");
  const reviewable = !!term && canReviewTerm(term.strm);
  const sections = mainSections((e.sections || []).filter((s) => s.classNbr));
  // badges follow the chosen section's listing
  const code = (sections[0] && sections[0].code) || firstCode(e);
  const wso = useAppSelector(getWSO);
  const [termSections, setTermSections] = useState<
    CoursesSectionResponse[] | null
  >(null);
  const [loadingSections, setLoadingSections] = useState(false);
  const openReview = async () => {
    if (reviewing || sections.length > 0 || termSections || !term) {
      setReviewing(!reviewing);
      return;
    }
    setLoadingSections(true);
    setError(null);
    try {
      const res = await wso.coursesService.getCourseInSemester(
        term.strm || 0,
        e.crseID || ""
      );
      const list = pickableSections(res.data && res.data.sections, true);
      if (list.length === 0) {
        setError("No sections to review that semester.");
      } else {
        setTermSections(list);
        setReviewing(true);
      }
    } catch (err) {
      setError("Couldn't load the sections.");
    }
    setLoadingSections(false);
  };

  let status: React.ReactNode = null;
  if (term && reviewable) {
    if (e.hasReview && reviews.length > 0) {
      status = (
        <Tooltip text="Reviewed" contents>
          <button
            type="button"
            className="cp-tr-status cp-tr-status--done"
            aria-label="Reviewed"
            onClick={() => my.showReview(reviews[0].id || null)}
          >
            ✓
          </button>
        </Tooltip>
      );
    } else if (e.hasReview) {
      status = (
        <Tooltip text="Reviewed" focusable={false}>
          <span
            className="cp-tr-status cp-tr-status--done"
            role="img"
            aria-label="Reviewed"
          >
            ✓
          </span>
        </Tooltip>
      );
    }
  }
  const reviewNbr = sections.length === 1 ? sections[0].classNbr : undefined;

  return (
    <m.li
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={e.hidden ? "cp-tr-line cp-tr-line--hidden" : "cp-tr-line"}
    >
      <span
        className="cp-tr-code"
        onMouseEnter={onHover && (() => onHover(e.id ?? null))}
      >
        {code}
      </span>
      <Link
        onMouseEnter={onHover && (() => onHover(e.id ?? null))}
        className="cp-title cp-title-link cp-tr-title"
        to={coursePagePath(e.crseID || "", term && term.strm)}
        state={{ fromList: true }}
      >
        {title}
      </Link>
      {chips.length > 0 && (
        <span className="cp-tr-chips">
          <DreqBadges dreqs={chips} />
        </span>
      )}
      <span className="cp-tr-state">{status}</span>
      <MyItemMenu
        entry={e}
        reviews={reviews}
        onError={setError}
        onChangeSection={
          term && onChanging ? () => onChanging(!changing) : undefined
        }
        changing={changing}
        onReview={
          reviewable && !e.hasReview && factrak && !loadingSections
            ? openReview
            : undefined
        }
      />
      {listing && <BookmarkListing entry={e} listing={listing} />}
      {changing && term && (
        <SectionChange
          entry={e}
          strm={term.strm}
          onDone={() => onChanging && onChanging(false)}
          onPreview={onPreview}
        />
      )}
      {(error || posted) && (
        <span
          className={error ? "cp-tr-note cp-tr-note--error" : "cp-tr-note"}
          role={error ? "alert" : "status"}
        >
          {error || posted}
        </span>
      )}
      {reviewing && term && (
        <Dialog
          title={`Review ${[code, title].filter(Boolean).join(" ")}`}
          subtitle={term.label}
          onClose={() => setReviewing(false)}
        >
          <ReviewForm
            heading={false}
            strm={term.strm}
            sections={sections.length > 0 ? sections : termSections || []}
            classNbr={reviewNbr}
            title={[code, title].filter(Boolean).join(" ")}
            onCancel={() => setReviewing(false)}
            onDone={(message) => {
              setReviewing(false);
              setPosted(message);
            }}
          />
        </Dialog>
      )}
    </m.li>
  );
};

type YearGroup = {
  end: number;
  terms: Array<{ t: number; label: string; entries: MyCourse[] }>;
};

type LoadTerm = (
  strm: number
) => Promise<{ courses: CoursesTermCourseResponse[] }>;

const Transcript = ({
  entries,
  activeStrm,
  loadTerm,
  onPreview,
  onHover,
  onTerm,
}: {
  entries: MyCourse[];
  activeStrm?: number | null;
  loadTerm: LoadTerm;
  onPreview: (ghost: MyCourse | null) => void;
  onHover: (id: number | null) => void;
  onTerm: (strm: number) => void;
}) => {
  // one section change open at a time
  const [changing, setChanging] = useState<{ id: number; strm: number } | null>(
    null
  );
  // close when viewing another semester
  useEffect(() => {
    setChanging((c) => (c && c.strm !== activeStrm ? null : c));
  }, [activeStrm]);
  const reviews = useMyReviews();
  const years: YearGroup[] = [];
  const dated = entries
    .filter((e) => termOf(e))
    .sort((a, b) => {
      const ta = termOf(a) as MyTerm;
      const tb = termOf(b) as MyTerm;
      return ta.strm - tb.strm || (a.id || 0) - (b.id || 0);
    });
  dated.forEach((e) => {
    const t = termOf(e) as MyTerm;
    const end = yearOf(t.strm);
    let year = years.find((y) => y.end === end);
    if (!year) {
      year = { end, terms: [] };
      years.push(year);
    }
    const last = year.terms[year.terms.length - 1];
    if (last && last.t === t.strm) last.entries.push(e);
    else {
      year.terms.push({
        t: t.strm,
        label: TERM_NAMES[t.strm % 10] || t.label,
        entries: [e],
      });
    }
  });
  const saved = entries.filter((e) => !termOf(e));
  const [bookmarks, setBookmarks] = useSessionChoice(
    "cp-bookmarks",
    ["open", "closed"] as const,
    "open"
  );
  const [offered, setOffered] = useState<{
    strm: number;
    byID: Map<string, CoursesTermCourseResponse>;
  } | null>(null);
  const [offerings, setOfferings] = useSessionChoice(
    "cp-bookmark-offerings",
    ["show", "hide"] as const,
    "show"
  );
  const showListings =
    bookmarks === "open" &&
    offerings === "show" &&
    saved.length > 0 &&
    !!activeStrm;
  useLiveEffect(
    (live) => {
      if (!showListings || !activeStrm) return;
      loadTerm(activeStrm)
        .then((payload) => {
          if (!live()) return;
          const byID = new Map<string, CoursesTermCourseResponse>();
          payload.courses.forEach((c) => c.crseID && byID.set(c.crseID, c));
          setOffered({ strm: activeStrm, byID });
        })
        .catch(() => undefined);
    },
    [showListings, activeStrm, loadTerm]
  );
  const listingOf = (e: MyCourse): Listing | undefined => {
    if (!showListings || !activeStrm) return undefined;
    if (!offered || offered.strm !== activeStrm) {
      return { strm: activeStrm, course: undefined, onPreview };
    }
    return {
      strm: activeStrm,
      course: offered.byID.get(e.crseID || "") || null,
      onPreview,
    };
  };
  const activeYear = activeStrm ? yearOf(activeStrm) : 0;
  const ordered = years
    .filter((y) => y.end === activeYear)
    .concat(years.filter((y) => y.end !== activeYear));

  return (
    // highlight clears only on leaving the list
    <div className="cp-tr" onMouseLeave={() => onHover(null)}>
      {saved.length > 0 && (
        <section className="cp-tr-year">
          <h4 className="cp-tr-year-h">
            <button
              type="button"
              className="cp-tr-year-toggle"
              aria-expanded={bookmarks === "open"}
              onClick={() =>
                setBookmarks(bookmarks === "open" ? "closed" : "open")
              }
            >
              Your bookmarks
              <i className="material-icons cp-tr-caret" aria-hidden="true">
                {bookmarks === "open" ? "expand_more" : "chevron_right"}
              </i>
            </button>
            {activeStrm && (
              <RowMenu
                label="Bookmarks options"
                items={[
                  {
                    label: `${
                      offerings === "show" ? "Hide" : "Show"
                    } offerings for ${strmLabel(activeStrm)}`,
                    onSelect: () =>
                      setOfferings(offerings === "show" ? "hide" : "show"),
                  },
                ]}
              />
            )}
          </h4>
          {bookmarks === "open" && (
            <div className="cp-tr-term">
              <h5 className="cp-tr-term-h">All-time</h5>
              <ul className="cp-tr-lines">
                <AnimatePresence initial={false}>
                  {saved.map((e) => (
                    <TranscriptLine
                      key={e.id}
                      entry={e}
                      reviews={reviewsOf(reviews, e)}
                      listing={listingOf(e)}
                      onHover={() => onHover(null)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          )}
        </section>
      )}
      {ordered.map((y) => {
        return (
          <section className="cp-tr-year" key={y.end}>
            <h4 className="cp-tr-year-h">
              {y.end - 1}–{String(y.end).slice(2)}
            </h4>
            {y.terms.map((t) => (
              <div
                className={
                  t.t === activeStrm
                    ? "cp-tr-term cp-tr-term--active"
                    : "cp-tr-term"
                }
                key={t.t}
              >
                <h5 className="cp-tr-term-h">{t.label}</h5>
                <ul className="cp-tr-lines">
                  <AnimatePresence initial={false}>
                    {t.entries.map((e) => (
                      <TranscriptLine
                        key={e.id}
                        entry={e}
                        reviews={reviewsOf(reviews, e)}
                        onHover={
                          t.t === activeStrm ? onHover : () => onHover(null)
                        }
                        changing={!!changing && changing.id === e.id}
                        onChanging={(open) => {
                          setChanging(
                            open ? { id: e.id || 0, strm: t.t } : null
                          );
                          if (open && t.t !== activeStrm) onTerm(t.t);
                        }}
                        onPreview={t.t === activeStrm ? onPreview : undefined}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
};

const SectionPick = ({
  entry: e,
  strm,
  component,
  onPreview,
}: {
  entry: MyCourse;
  strm: number;
  component?: string;
  onPreview: (ghost: MyCourse | null) => void;
}) => {
  const wso = useAppSelector(getWSO);
  const my = useMyCourses();
  const [sections, setSections] = useState<CoursesSectionResponse[] | null>(
    null
  );
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const code = firstCode(e) || e.title || "";
  const kind = component ? componentName(component) : "";

  useLiveEffect(
    (live) => {
      setSections(null);
      setError(null);
      wso.coursesService
        .getCourseInSemester(strm, e.crseID || "")
        .then((res) => {
          if (!live()) return;
          const all = pickableSections(res.data && res.data.sections);
          const list = component
            ? all.filter((s) => s.component === component)
            : mainSections(all);
          if (list.length === 0) setError("No sections that semester.");
          setSections(list);
        })
        .catch(() => live() && setError("Couldn't load the sections."));
    },
    [wso, strm, e.crseID, component]
  );

  const pick = async (classNbr: number) => {
    setBusy(classNbr);
    onPreview(null);
    const chosen = (e.sections || []).map((s) => s.classNbr || 0);
    const failure = await my.update(e.id || 0, {
      classNbrs: component ? [...chosen.filter(Boolean), classNbr] : [classNbr],
    });
    setBusy(null);
    if (failure) setError(failure);
  };

  return (
    <li className="cp-tt-note-item">
      <span>
        Pick a {kind ? kind.toLowerCase() : "section"} for{" "}
        <Link
          to={coursePagePath(e.crseID || "", strm || undefined)}
          state={{ fromList: true }}
        >
          {code}
        </Link>
      </span>
      {sections && sections.length > 0 && (
        <SectionRows
          rows={sections}
          strm={strm}
          busy={busy}
          onToggle={(s) => pick(s.classNbr || 0)}
          onPreview={(s) => onPreview(s ? ghostOf(e, s) : null)}
          tooltip={false}
        />
      )}
      {error && <span className="cp-tr-note cp-tr-note--error"> {error}</span>}
    </li>
  );
};

const MINE_STRM_KEY = "coursesPreview.mine.strm";

const MyCoursesView = ({
  terms,
  loadTerm,
}: {
  terms: CoursesTermResponse[];
  loadTerm: LoadTerm;
}) => {
  const [ghost, setGhost] = useState<MyCourse | null>(null);
  const ghostClear = useRef<number | undefined>(undefined);
  // keep preview while moving between add buttons
  const previewGhost = useCallback((g: MyCourse | null) => {
    window.clearTimeout(ghostClear.current);
    if (g) setGhost(g);
    else ghostClear.current = window.setTimeout(() => setGhost(null), 120);
  }, []);
  const [hoverId, setHoverId] = useState<number | null>(null);
  const hoverClear = useRef<number | undefined>(undefined);
  // keep highlight while moving between rows
  const hoverRow = useCallback((id: number | null) => {
    window.clearTimeout(hoverClear.current);
    if (id !== null) setHoverId(id);
    else hoverClear.current = window.setTimeout(() => setHoverId(null), 120);
  }, []);
  const my = useMyCourses();
  const sideRef = useRef<HTMLDivElement>(null);
  const ttRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = sideRef.current;
    if (!el) return undefined;
    let kept = 0;
    let shown = el.clientHeight > 0;
    const track = () => {
      if (el.clientHeight > 0) kept = el.scrollTop;
    };
    const observer = new ResizeObserver(() => {
      const now = el.clientHeight > 0;
      if (now && !shown) el.scrollTop = kept;
      shown = now;
    });
    el.addEventListener("scroll", track, { passive: true });
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", track);
      observer.disconnect();
    };
  }, []);
  const [picked, setPickedState] = useState<number | null>(null);
  useEffect(() => {
    if (picked === null && terms.length) {
      setPickedState(savedStrm(MINE_STRM_KEY, terms));
    }
  }, [terms, picked]);
  const setPicked = (strm: number) => {
    setPickedState(strm);
    saveSession(MINE_STRM_KEY, String(strm));
  };
  const current = currentTerm(terms);
  const strm = picked || (current && current.strm) || null;
  const term = terms.find((t) => t.strm === strm);
  const wso = useAppSelector(getWSO);
  const fileInput = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [preview, setPreview] =
    useState<CoursesTranscriptPreviewResponse | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNote, setImportNote] = useState<string | null>(null);

  const pickPdf = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (!file) return;
    setReading(true);
    setPreview(null);
    setImportError(null);
    setImportNote(null);
    try {
      setPreview(
        (await wso.coursesService.previewMyTranscript(file)).data || null
      );
    } catch (e) {
      setImportError(
        errorCode(e) === UNREADABLE_PDF
          ? "Couldn't read that PDF. Upload a one-page academic progress report or internal transcript from the Registrar."
          : "Couldn't read that PDF."
      );
    }
    setReading(false);
  };

  const fileField = (
    <input
      ref={fileInput}
      type="file"
      accept="application/pdf,.pdf"
      className="cp-ti-file"
      onChange={pickPdf}
    />
  );
  const importButton = (
    <span className="cp-ti-trigger">
      {fileField}
      <button
        type="button"
        className="cp-link cp-ti-open"
        disabled={reading}
        onClick={() => fileInput.current && fileInput.current.click()}
      >
        {reading ? "Reading…" : "Import transcript/APR"}
      </button>
      <Tooltip text={PDF_NOTE} contents>
        <span
          className="cp-ti-info"
          role="img"
          tabIndex={0}
          aria-label={PDF_NOTE}
        >
          i
        </span>
      </Tooltip>
    </span>
  );
  const importStatus = (
    <>
      {importError && (
        <p className="cp-error" role="alert">
          {importError}
        </p>
      )}
      {importNote && <p className="cp-ti-muted">{importNote}</p>}
      {preview && (
        <TranscriptImport
          preview={preview}
          onClose={() => setPreview(null)}
          onDone={(note) => {
            setPreview(null);
            setImportNote(note);
          }}
        />
      )}
    </>
  );

  if (!my.loaded) return <MineSkeleton />;
  if (my.failed) {
    return <p className="cp-placeholder">Couldn&apos;t load your courses.</p>;
  }
  if (my.entries.length === 0) {
    return (
      <>
        <p className="cp-placeholder cp-mine-empty">
          Nothing here yet. Add courses as you browse, or {fileField}
          <button
            type="button"
            className="cp-link"
            disabled={reading}
            onClick={() => fileInput.current && fileInput.current.click()}
          >
            {reading ? "reading your transcript…" : "import your transcript"}
          </button>
          .
        </p>
        {importStatus}
      </>
    );
  }

  const inTerm = my.entries.filter((e) => {
    const t = termOf(e);
    return !!t && t.strm === strm;
  });
  const visible = inTerm.filter((e) => !e.hidden);
  const colorOf = (e: MyCourse) =>
    inTerm
      .slice()
      .sort((a, b) => (a.id || 0) - (b.id || 0))
      .findIndex((x) => x.id === e.id);

  const noSection = visible.filter((e) => (e.sections || []).length === 0);
  const remember: Array<{ entry: MyCourse; component: string }> = [];
  visible
    .filter((e) => (e.sections || []).length > 0)
    .forEach((e) =>
      (e.missingComponents || []).forEach((c) =>
        remember.push({ entry: e, component: c })
      )
    );

  const canExport =
    hasTermDates(term) &&
    visible.some((e) =>
      (e.sections || []).some((s) => (s.meetings || []).length > 0)
    );

  const schedule = (
    <>
      <div className="cp-mine-head">
        <h3 className="cp-dept-h">
          Schedule
          {strm && (
            <RowMenu
              label="Schedule options"
              items={[
                {
                  label: "Add to Google Calendar",
                  disabled: !canExport,
                  onSelect: () =>
                    exportGoogleCalendar(visible, strm, term)
                      .then((n) =>
                        window.alert(
                          `Added ${n} ${n === 1 ? "class" : "classes"} to Google Calendar.`
                        )
                      )
                      .catch((err: Error) => window.alert(err.message)),
                },
                {
                  label: "Export to calendar (.ics)",
                  disabled: !canExport,
                  onSelect: () => exportICS(visible, strm, term),
                },
                {
                  label: "Save as image (.png)",
                  onSelect: () => {
                    const node =
                      ttRef.current && ttRef.current.querySelector(".cp-tt");
                    if (node) exportPNG(node as HTMLElement, strm);
                  },
                },
              ]}
            />
          )}
        </h3>
        <TermHeader terms={terms} strm={strm} onChange={setPicked} inline />
      </div>
      <section className="cp-mine-section" ref={ttRef}>
        {(remember.length > 0 || noSection.length > 0) && (
          <div className="cp-tt-note">
            <h3>Just a note</h3>
            {remember.length > 0 && (
              <>
                <p>Remember to include:</p>
                <ul>
                  {remember.map((r) => (
                    <SectionPick
                      key={`${r.entry.id}-${r.component}`}
                      entry={r.entry}
                      strm={strm || 0}
                      component={r.component}
                      onPreview={previewGhost}
                    />
                  ))}
                </ul>
              </>
            )}
            {noSection.length > 0 && (
              <ul>
                {noSection.map((e) => (
                  <SectionPick
                    key={e.id}
                    entry={e}
                    strm={strm || 0}
                    onPreview={previewGhost}
                  />
                ))}
              </ul>
            )}
          </div>
        )}
        {strm && (
          <MyTimetable
            entries={ghost ? visible.concat(ghost) : visible}
            colorOf={colorOf}
            strm={strm}
            label={(term && term.label) || ""}
            ghostId={GHOST_ID}
            hoverId={hoverId}
          />
        )}
      </section>
    </>
  );

  return (
    <div className="cp-mine-cols">
      <div className="cp-mine-col">{schedule}</div>
      <div className="cp-mine-col" ref={sideRef}>
        <div className="cp-mine-head">
          <h3 className="cp-dept-h">Your courses</h3>
          {importButton}
        </div>
        {importStatus}
        <div className="cp-mine-dist">
          <MyDistributions />
        </div>
        <Transcript
          entries={my.entries}
          activeStrm={strm}
          loadTerm={loadTerm}
          onPreview={previewGhost}
          onHover={hoverRow}
          onTerm={setPicked}
        />
      </div>
    </div>
  );
};

export default MyCoursesView;
