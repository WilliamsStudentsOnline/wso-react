import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LazyMotion, MotionConfig } from "motion/react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";
import {
  CoursesAreaResponse,
  CoursesCourseSearchResult,
  CoursesProfessorSummaryResponse,
  CoursesTermCourseResponse,
  CoursesTermResponse,
} from "wso-api-client/lib/services/types";
import SearchBar from "../../ui/SearchBar";
import ServiceHeader from "../../ui/ServiceHeader";
import AttributePage from "./AttributePage";
import CourseRow, { RowShell } from "./CourseRow";
import { DreqBadges, PageTitle, TabBar } from "./CourseParts";
import CoursePage from "./CoursePage";
import ProfessorPage, { professorFlag } from "./ProfessorPage";
import RatingChip, { FactrakScores } from "./RatingChip";
import Combobox from "./Combobox";
import TermHeader, { ALL_TERMS } from "./TermHeader";
import MyCoursesView from "./MyCoursesView";
import MyReviews from "./MyReviews";
import FactrakPolicy from "./FactrakPolicy";
import RecentReviews from "./RecentReviews";

import {
  MyCoursesContext,
  termOf,
  useMyCourses,
  useMyCoursesState,
} from "./MyCourses";
import { Collapse } from "./Collapse";
import { DeptProfsSkeleton, InlineSkeleton, RowSkeletons } from "./Skeletons";
import {
  activeFilterCount,
  advancedFilterCount,
  offeredText,
  AttributeNames,
  attributeLabel,
  attributePath,
  byFirstCode,
  componentLabel,
  currentTerm,
  EXTRA_SUBJECT_NAMES,
  DPE_LABEL,
  EMPTY_FILTERS,
  Filters,
  matchesFilters,
  searchScore,
  MODE_KEY,
  scheduledSlots,
  professorPath,
  coursesPath,
  QFR_LABEL,
  WRITING_LABEL,
  pageScroller,
  loadSession,
  plural,
  saveSession,
  savedStrm,
  setCurrentStrm,
  scrollPageTo,
  termLabelOf,
  subjectCode,
  courseDreqs,
} from "./courseUtils";
import useRowDetail from "./RowDetail";
import { useLiveEffect, useSessionChoice } from "./hooks";
import { DEPARTMENT } from "../../../constants/departments";
import {
  END_TIMES,
  END_TIMES12,
  LEVELS,
  START_TIMES,
  START_TIMES12,
} from "../../../constants/constants";
import "./CoursesPreview.css";

const MODES = ["browse", "departments", "mine", "reviews"] as const;
type Mode = (typeof MODES)[number];

const STRM_KEY = "coursesPreview.strm";

const termFromParam = (
  param: string | null,
  terms: Array<{ strm?: number }>
): number | null => {
  if (param === "all") return ALL_TERMS;
  const n = Number(param);
  return param && n && terms.some((t) => t.strm === n) ? n : null;
};

const initialStrm = (): number | null => {
  const param = new URLSearchParams(window.location.search).get("term");
  if (param === "all") return ALL_TERMS;
  if (Number(param)) return Number(param);
  const saved = loadSession(STRM_KEY);
  if (saved === "0") return ALL_TERMS;
  return Number(saved) || null;
};

const DIVISION_OPTIONS: Array<[string, string]> = [
  ["div1", "Div I"],
  ["div2", "Div II"],
  ["div3", "Div III"],
];
const DISTRIBUTION_OPTIONS: Array<[string, string]> = [
  ["dpe", DPE_LABEL],
  ["qfr", QFR_LABEL],
  ["wac", WRITING_LABEL],
];
const OTHER_OPTIONS: Array<[string, string]> = [
  ["passFail", "Pass/fail OK"],
  ["fifthCourse", "Fifth course OK"],
];
const LEVEL_OPTIONS: Array<[number, string]> = LEVELS.map((l: number) => [
  l,
  `${l}00`,
]);
const timeLabel = (t: string) => t.trim().replace(/(AM|PM)$/, " $1");
const START_OPTIONS = START_TIMES.map((t: string, i: number) => ({
  value: t,
  label: timeLabel(START_TIMES12[i]),
}));
const END_OPTIONS = END_TIMES.map((t: string, i: number) => ({
  value: t,
  label: timeLabel(END_TIMES12[i]),
}));
const DAYS = ["M", "T", "W", "R", "F"];
type Recency = "" | "this-year" | "last-year" | "3-years";
const RECENCY_OPTIONS: Array<[Recency, string]> = [
  ["", "Any"],
  ["this-year", "Offered this year"],
  ["last-year", "Offered this or last year"],
  ["3-years", "Offered within past 3 years"],
];
type AllTimeFilters = {
  subject: string;
  levels: number[];
  divisions: string[];
  distributions: string[];
  offered: Recency;
};
const EMPTY_ALL_TIME: AllTimeFilters = {
  subject: "",
  levels: [],
  divisions: [],
  distributions: [],
  offered: "3-years",
};
const DEPT_TABS: Array<{ key: "courses" | "professors"; label: string }> = [
  { key: "courses", label: "Courses" },
  { key: "professors", label: "Professors" },
];
const SEARCH_PAGE = 50;
const PROF_RESULTS = 8;
const PAGE = 150;

const departmentName = (code: string) =>
  (DEPARTMENT as Record<string, string | undefined>)[code];

type TermPayload = { courses: CoursesTermCourseResponse[]; full: boolean };

const toggled = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : list.concat(value);

type ChipGroupProps<T> = {
  label: string;
  options: Array<[T, string]>;
  selected: T[];
  onToggle: (value: T) => void;
  className?: string;
};

const ResetPill = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="cp-pill" onClick={onClick}>
    <svg className="cp-pill-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5v3h3" />
    </svg>
    Reset
  </button>
);

const ProfessorCards = ({
  profs,
  field,
}: {
  profs: CoursesProfessorSummaryResponse[];
  field: "department" | "title";
}) => (
  <ul className="cp-prof-cards">
    {profs.map((p) => (
      <li key={p.id}>
        <Link
          className="cp-prof-card"
          to={professorPath(p.id || 0)}
          state={{ fromList: true }}
        >
          <span className="cp-prof-card-name">{p.name}</span>
          <span className="cp-prof-card-dept">
            {(p[field] || "").trim()}
            {professorFlag(p) && (
              <em
                className={`cp-badge ${
                  p.atWilliams === false ? "cp-badge--muted" : "cp-badge--note"
                }`}
              >
                {professorFlag(p)}
              </em>
            )}
            {!(p[field] || "").trim() && !professorFlag(p) && "\u00a0"}
          </span>
        </Link>
      </li>
    ))}
  </ul>
);

const areaKinds = (a: CoursesAreaResponse) =>
  (a.catalogKind || "").split(",").filter(Boolean);

const AreaBadges = ({ area }: { area: CoursesAreaResponse }) => (
  <>
    {areaKinds(area).map((k) => (
      <em key={k} className="cp-badge">
        {k}
      </em>
    ))}
    {!area.catalogURL && (
      <em className="cp-badge cp-badge--muted">not in catalog</em>
    )}
  </>
);

const ChipGroup = <T extends string | number>({
  label,
  options,
  selected,
  onToggle,
  className = "",
}: ChipGroupProps<T>) => (
  <div
    className={`cp-group ${className}`.trim()}
    role="group"
    aria-label={label}
  >
    <span className="cp-group-label">{label}</span>
    <div className="cp-chips">
      {options.map(([value, text]) => (
        <button
          key={String(value)}
          type="button"
          className={selected.includes(value) ? "cp-chip on" : "cp-chip"}
          aria-pressed={selected.includes(value)}
          onClick={() => onToggle(value)}
        >
          {text}
        </button>
      ))}
    </div>
  </div>
);

export type ExtraPage = "policy" | "recent";

const CoursesPreview = ({ page }: { page?: ExtraPage }) => {
  const wso = useAppSelector(getWSO);
  const [mode, setMode] = useSessionChoice<Mode>(MODE_KEY, MODES, "browse");
  const [error, setError] = useState<string | null>(null);

  const [terms, setTerms] = useState<CoursesTermResponse[]>([]);
  const [strm, setStrm] = useState<number | null>(initialStrm);
  const [courses, setCourses] = useState<CoursesTermCourseResponse[] | null>(
    null
  );
  const [hasDescriptions, setHasDescriptions] = useState(false);
  const [coursesStrm, setCoursesStrm] = useState<number | null>(null);
  const staleList = courses !== null && coursesStrm !== strm;
  const [scores, setScores] = useState<FactrakScores>({});
  const [scoresStrm, setScoresStrm] = useState<number | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [moreOpen, setMoreOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const rows = useRowDetail(() => setError("Couldn't load the course."));

  const [attributeNames, setAttributeNames] = useState<AttributeNames>({});
  const [areas, setAreas] = useState<CoursesAreaResponse[]>([]);
  const [openArea, setOpenArea] = useState<string | null>(null);
  const [descOpen, setDescOpen] = useState(false);
  const [deptTab, setDeptTab] = useState<"courses" | "professors">("courses");
  const [deptProfs, setDeptProfs] = useState<
    CoursesProfessorSummaryResponse[] | null
  >(null);
  const [hideEmpty, setHideEmpty] = useState(true);
  const lastArea = useRef<string | null>(null);
  const refocusArea = useRef(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CoursesCourseSearchResult[]>([]);
  const [resultTotal, setResultTotal] = useState(0);
  const [scopeTotals, setScopeTotals] = useState<Record<string, number>>({});
  const [allFilters, setAllFilters] = useState<AllTimeFilters>(EMPTY_ALL_TIME);
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resultsLoaded, setResultsLoaded] = useState(false);
  const searchSeq = useRef(0);
  const [profResults, setProfResults] = useState<
    CoursesProfessorSummaryResponse[]
  >([]);

  const navigate = useNavigate();
  const [urlParams, setUrlParams] = useSearchParams();
  const termParam = urlParams.get("term");
  const splat = useParams()["*"] || "";
  const pageMatch = splat.match(/^course\/([^/]+)/);
  const pageCrseID = pageMatch ? decodeURIComponent(pageMatch[1]) : null;
  const profMatch = splat.match(/^professor\/(\d+)/);
  const pageProfID = profMatch ? Number(profMatch[1]) : null;
  const attrMatch = splat.match(/^attribute\/([^/]+)/);
  const pageAttr = attrMatch ? decodeURIComponent(attrMatch[1]) : null;
  const onPage = !!pageCrseID || !!pageProfID || !!pageAttr;
  const listScroll = useRef(0);
  const wasOnPage = useRef(false);
  useEffect(() => {
    if (onPage) return undefined;
    const scroller = pageScroller();
    const track = () => {
      if (!wasOnPage.current) listScroll.current = scroller.scrollTop;
    };
    track();
    scroller.addEventListener("scroll", track, { passive: true });
    return () => scroller.removeEventListener("scroll", track);
  }, [onPage]);
  const pageKey =
    pageCrseID ||
    (pageProfID ? `p${pageProfID}` : "") ||
    (pageAttr ? `a${pageAttr}` : "");
  useLayoutEffect(() => {
    if (onPage) scrollPageTo(0);
    else if (wasOnPage.current) scrollPageTo(listScroll.current);
    wasOnPage.current = onPage;
  }, [onPage, pageKey]);

  const termParamRef = useRef(termParam);
  termParamRef.current = termParam;
  useEffect(() => {
    const fromUrl = termFromParam(termParam, terms);
    if (fromUrl !== null) setStrm(fromUrl);
  }, [termParam, terms]);

  useEffect(() => {
    wso.coursesService
      .listCourseTerms()
      .then((res) => {
        const list = res.data || [];
        setTerms(list);
        setCurrentStrm((list.find((t) => t.current) || {}).strm);
        const current = currentTerm(list);
        const fromUrl = termFromParam(termParamRef.current, list);
        const saved = savedStrm(STRM_KEY, list, true);
        if (fromUrl !== null) setStrm(fromUrl);
        else if (saved !== null) setStrm(saved);
        else if (current && current.strm) setStrm(current.strm);
      })
      .catch(() => setError("Couldn't load semesters."));
  }, [wso]);

  useEffect(() => {
    wso.coursesService
      .listCourseAttributes()
      .then((res) => {
        const names: AttributeNames = {};
        (res.data || []).forEach((a) => {
          if (a.code && a.name) names[a.code] = a.name;
        });
        setAttributeNames(names);
      })
      .catch(() => undefined);
    wso.coursesService
      .listCourseAreas()
      .then((res) => setAreas(res.data || []))
      .catch(() => setError("Couldn't load departments."));
  }, [wso]);

  const termCache = useRef(new Map<number, TermPayload>());
  const termFetches = useRef(new Map<string, Promise<TermPayload>>());
  const scoreCache = useRef(new Map<number, FactrakScores>());
  const scoreFetches = useRef(new Map<number, Promise<FactrakScores>>());

  const loadTerm = useCallback(
    (term: number, full: boolean): Promise<TermPayload> => {
      const cached = termCache.current.get(term);
      if (cached && (cached.full || !full)) return Promise.resolve(cached);
      const key = `${term}:${full ? "full" : "light"}`;
      const pending = termFetches.current.get(key);
      if (pending) return pending;
      const request = wso.coursesService
        .getCourseTermCatalog(
          term,
          full ? { include: "description" } : undefined
        )
        .then((res) => {
          termFetches.current.delete(key);
          const prev = termCache.current.get(term);
          if (!prev || !prev.full) {
            termCache.current.set(term, {
              courses: (res.data && res.data.courses) || [],
              full,
            });
          }
          return termCache.current.get(term) as TermPayload;
        })
        .catch((e) => {
          termFetches.current.delete(key);
          throw e;
        });
      termFetches.current.set(key, request);
      return request;
    },
    [wso]
  );

  const loadLightTerm = useCallback(
    (term: number) => loadTerm(term, false),
    [loadTerm]
  );

  const loadScores = useCallback(
    (term: number): Promise<FactrakScores> => {
      const cached = scoreCache.current.get(term);
      if (cached) return Promise.resolve(cached);
      const pending = scoreFetches.current.get(term);
      if (pending) return pending;
      const request = wso.coursesService
        .getCourseTermFactrak(term)
        .then((res) => {
          const byID: FactrakScores = {};
          (res.data || []).forEach((sc) => {
            if (sc.crseID) byID[sc.crseID] = sc;
          });
          return byID;
        })
        .catch(() => ({}) as FactrakScores)
        .then((byID) => {
          scoreFetches.current.delete(term);
          scoreCache.current.set(term, byID);
          return byID;
        });
      scoreFetches.current.set(term, request);
      return request;
    },
    [wso]
  );

  useLiveEffect(
    (live) => {
      if (!strm) return;
      setShown(PAGE);
      const show = (payload: TermPayload) =>
        loadScores(strm).then((byID) => {
          if (!live()) return;
          setScores(byID);
          setScoresStrm(strm);
          setCourses(payload.courses);
          setCoursesStrm(strm);
          setHasDescriptions(payload.full);
        });
      const cached = termCache.current.get(strm);
      if (cached) show(cached);
      else setHasDescriptions(false);
      const fullPending = termFetches.current.has(`${strm}:full`);
      const first =
        cached || fullPending
          ? Promise.resolve()
          : loadTerm(strm, false).then(show);
      first
        .then(() => loadTerm(strm, true))
        .then((payload) => {
          show(payload);
          if (!live()) return;
          const i = terms.findIndex((t) => t.strm === strm);
          [terms[i - 1], terms[i + 1]].forEach((t) => {
            if (i < 0 || !t || !t.strm) return;
            loadTerm(t.strm, true).catch(() => undefined);
            loadScores(t.strm);
          });
        })
        .catch(() => live() && setError("Couldn't load the semester."));
    },
    [strm, terms, loadTerm, loadScores]
  );

  const area = openArea
    ? areas.find((a) => a.abbreviation === openArea)
    : undefined;

  useLiveEffect(
    (live) => {
      setDeptProfs(null);
      if (!openArea) return;
      wso.coursesService
        .searchProfessors({ area: openArea, limit: 100 })
        .then((res) => live() && setDeptProfs(res.data || []))
        .catch(() => live() && setDeptProfs([]));
    },
    [wso, openArea]
  );

  const descParas = (area?.description || "")
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter(Boolean);

  const deptAll = mode === "departments" && strm === ALL_TERMS && !!area;
  const allTime = (mode === "browse" && strm === ALL_TERMS) || deptAll;
  const allScope = deptAll ? openArea : "";
  const lastScope = useRef(allScope);

  const searchParams = (offset: number) => ({
    q: query.trim() || undefined,
    subject: deptAll
      ? area && area.catalogSubjects
      : (allFilters.subject && [allFilters.subject]) || undefined,
    level: allFilters.levels.length ? allFilters.levels : undefined,
    division: allFilters.divisions.length ? allFilters.divisions : undefined,
    distribution: allFilters.distributions.length
      ? allFilters.distributions
      : undefined,
    offered: allFilters.offered || undefined,
    limit: SEARCH_PAGE,
    offset,
  });

  useEffect(() => {
    if (!allTime) return undefined;
    const seq = ++searchSeq.current;
    if (lastScope.current !== allScope) {
      lastScope.current = allScope;
      setResults([]);
      setResultsLoaded(false);
    }
    setRefreshing(true);
    const timer = setTimeout(() => {
      setSearching(true);
      wso.coursesService
        .searchCourses(searchParams(0))
        .then((res) => {
          if (seq !== searchSeq.current) return;
          setResults(res.data || []);
          setResultTotal(res.paginationTotal || (res.data || []).length);
        })
        .catch(() => setError("Couldn't search courses."))
        .then(() => seq === searchSeq.current && setResultsLoaded(true))
        .then(() => seq === searchSeq.current && setSearching(false))
        .then(() => seq === searchSeq.current && setRefreshing(false));
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wso, query, allFilters, allTime, allScope]);

  const scopeTotal = scopeTotals[allScope || ""];
  useLiveEffect(
    (live) => {
      if (!allTime || scopeTotal !== undefined) return;
      wso.coursesService
        .searchCourses({
          subject: deptAll ? area && area.catalogSubjects : undefined,
          limit: 1,
        })
        .then((res) => {
          if (!live()) return;
          const total = res.paginationTotal || 0;
          setScopeTotals((prev) => ({ ...prev, [allScope || ""]: total }));
        })
        .catch(() => undefined);
    },
    [wso, allTime, allScope, scopeTotal]
  );

  useLiveEffect(
    (live) => {
      const q = query.trim();
      if (!(mode === "browse" && strm === ALL_TERMS) || !q) {
        setProfResults([]);
        return undefined;
      }
      const timer = setTimeout(() => {
        wso.coursesService
          .searchProfessors({ q, limit: PROF_RESULTS })
          .then((res) => live() && setProfResults(res.data || []))
          .catch(() => live() && setProfResults([]));
      }, 200);
      return () => clearTimeout(timer);
    },
    [wso, query, mode, strm]
  );

  const loadMoreResults = () => {
    const seq = searchSeq.current;
    setSearching(true);
    wso.coursesService
      .searchCourses(searchParams(results.length))
      .then((res) => {
        if (seq !== searchSeq.current) return;
        setResults((prev) => prev.concat(res.data || []));
      })
      .catch(() => setError("Couldn't search courses."))
      .then(() => seq === searchSeq.current && setSearching(false));
  };

  const toggleAllTime = <K extends "levels" | "divisions" | "distributions">(
    key: K,
    value: AllTimeFilters[K][number]
  ) =>
    setAllFilters((prev) => ({
      ...prev,
      [key]: toggled(prev[key] as Array<typeof value>, value),
    }));

  const areaNames = useMemo(() => {
    const names: Record<string, string> = {};
    areas.forEach((a) =>
      (a.catalogSubjects || []).forEach((code) => {
        if (a.name) names[code] = a.name;
      })
    );
    return names;
  }, [areas]);

  const coursesByArea = useMemo(() => {
    const out: Record<string, CoursesTermCourseResponse[]> = {};
    areas.forEach((a) => {
      const subjects = a.catalogSubjects || [];
      out[a.abbreviation || ""] = (courses || [])
        .filter((c) =>
          (c.listings || []).some((l) => subjects.includes(l.subject || ""))
        )
        .sort(byFirstCode);
    });
    return out;
  }, [areas, courses]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    (courses || []).forEach((c) =>
      (c.listings || []).forEach((l) => l.subject && set.add(l.subject))
    );
    return Array.from(set)
      .sort()
      .map((code) => {
        const name =
          areaNames[code] || departmentName(code) || EXTRA_SUBJECT_NAMES[code];
        return { value: code, label: name ? `${code} (${name})` : code };
      });
  }, [courses, areaNames]);

  const allSubjects = useMemo(() => {
    const set = new Set<string>(subjects.map((o) => o.value));
    areas.forEach((a) => (a.catalogSubjects || []).forEach((c) => set.add(c)));
    return Array.from(set)
      .sort()
      .map((code) => {
        const name =
          areaNames[code] || departmentName(code) || EXTRA_SUBJECT_NAMES[code];
        return { value: code, label: name ? `${code} (${name})` : code };
      });
  }, [subjects, areas, areaNames]);

  const components = useMemo(() => {
    const set = new Set<string>();
    (courses || []).forEach((c) =>
      (c.sections || []).forEach((s) => s.component && set.add(s.component))
    );
    return Array.from(set)
      .sort()
      .map((code) => ({ value: code, label: componentLabel(code) }));
  }, [courses]);

  const myCourses = useMyCourses();
  const schedule = useMemo(() => {
    const slots = scheduledSlots(myCourses.entries, strm);
    const crseIDs = new Set<string>();
    myCourses.entries.forEach((e) => {
      const t = termOf(e);
      if (!e.hidden && e.crseID && t && t.strm === strm) crseIDs.add(e.crseID);
    });
    return { slots, crseIDs };
  }, [myCourses.entries, strm]);

  const subjectNames = useMemo(() => {
    const names: Record<string, string> = {};
    (courses || []).forEach((c) =>
      (c.listings || []).forEach((l) => {
        const code = l.subject || "";
        const name =
          areaNames[code] || departmentName(code) || EXTRA_SUBJECT_NAMES[code];
        if (name) names[code] = name;
      })
    );
    return names;
  }, [courses, areaNames]);

  const filtered = useMemo(() => {
    const matches = (courses || []).filter((c) =>
      matchesFilters(c, filters, schedule, subjectNames)
    );
    if (!filters.q.trim()) return matches.sort(byFirstCode);
    const score = new Map(
      matches.map((c) => [c, searchScore(c, filters.q, subjectNames)])
    );
    return matches.sort(
      (a, b) => (score.get(b) || 0) - (score.get(a) || 0) || byFirstCode(a, b)
    );
  }, [courses, filters, schedule, subjectNames]);

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setShown(PAGE);
  };
  const toggleIn = <K extends keyof Filters>(key: K, value: unknown) =>
    setFilter(key, toggled(filters[key] as unknown[], value) as Filters[K]);
  const moreCount = advancedFilterCount(filters);
  const activeFilters = activeFilterCount(filters);

  const filterAnchor = useRef<HTMLDivElement>(null);
  const [filtersOffscreen, setFiltersOffscreen] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  useEffect(() => {
    const el = filterAnchor.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      const above =
        !entry.isIntersecting &&
        entry.boundingClientRect.bottom < window.innerHeight / 2;
      setFiltersOffscreen(above);
      if (!above) setDockOpen(false);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mode, strm, onPage]);

  // keep the docked panel open by starting results just below the hidden filters
  useEffect(() => {
    const el = filterAnchor.current;
    if (!dockOpen || !el) return;
    const scroller = pageScroller();
    const top =
      scroller === document.scrollingElement
        ? 0
        : scroller.getBoundingClientRect().top;
    scroller.scrollTop += el.getBoundingClientRect().bottom - top + 1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const switchMode = (next: Mode) => {
    if (onPage || page) navigate(coursesPath);
    setMode(next);
    rows.close();
    if (next !== mode) scrollPageTo(0);
  };

  const wantedReview = myCourses.focusReview;
  useEffect(() => {
    if (wantedReview !== null && mode !== "reviews") switchMode("reviews");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedReview]);

  const editReviewParam = urlParams.get("editReview");
  useEffect(() => {
    if (editReviewParam && mode !== "reviews") switchMode("reviews");
  }, [editReviewParam, mode, switchMode]);

  const openDepartment = (abbrev: string) => {
    rows.close();
    setOpenArea(abbrev);
    setDescOpen(false);
    setDeptTab("courses");
    lastArea.current = abbrev;
    scrollPageTo(0);
  };

  const closeDepartment = () => {
    rows.close();
    setOpenArea(null);
    refocusArea.current = true;
  };

  useEffect(() => {
    if (openArea || !refocusArea.current || !lastArea.current) return;
    refocusArea.current = false;
    const card = document.getElementById(`cp-dept-${lastArea.current}`);
    if (card) card.focus();
  }, [openArea]);

  const listedAreas = useMemo(
    () =>
      hideEmpty
        ? areas.filter(
            (a) =>
              !!a.catalogURL &&
              (courses === null ||
                strm === ALL_TERMS ||
                (coursesByArea[a.abbreviation || ""] || []).length > 0)
          )
        : areas,
    [areas, hideEmpty, courses, strm, coursesByArea]
  );

  const termLabel = termLabelOf(terms, strm);

  const ratingFor = (c: CoursesTermCourseResponse) =>
    c.crseID && scoresStrm === coursesStrm && scores[c.crseID] ? (
      <RatingChip score={scores[c.crseID]} />
    ) : undefined;

  const termHeader = (
    <TermHeader
      allOption
      terms={terms}
      strm={strm}
      onChange={(next) => {
        rows.close();
        setStrm(next);
        saveSession(STRM_KEY, String(next));
        const params = new URLSearchParams(urlParams);
        params.set("term", next === ALL_TERMS ? "all" : String(next));
        setUrlParams(params, { replace: true });
      }}
    />
  );

  const blurSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const allTimeList = (showSubject: boolean, showProfs: boolean) => (
    <>
      <SearchBar
        id="cp-search-all"
        className="cp-search"
        value={query}
        onChange={setQuery}
        onSubmit={blurSearch}
        placeholder="Search every course by title, code, instructor or description"
      />
      <div className="cp-filters">
        {showSubject && (
          <Combobox
            id="cp-all-subject"
            label="Subject"
            placeholder="All subjects"
            className="cp-combo--subject"
            showValue
            options={allSubjects}
            value={allFilters.subject}
            onChange={(v) => setAllFilters((prev) => ({ ...prev, subject: v }))}
          />
        )}
        <ChipGroup
          label="Level"
          options={LEVEL_OPTIONS}
          selected={allFilters.levels}
          onToggle={(v) => toggleAllTime("levels", v)}
        />
        <ChipGroup
          label="Division"
          options={DIVISION_OPTIONS}
          selected={allFilters.divisions}
          onToggle={(v) => toggleAllTime("divisions", v)}
        />
        <ChipGroup
          label="Distribution"
          options={DISTRIBUTION_OPTIONS}
          selected={allFilters.distributions}
          onToggle={(v) => toggleAllTime("distributions", v)}
        />
        <label className="cp-field">
          <span>Recency</span>
          <select
            value={allFilters.offered}
            onChange={(e) => {
              const offered = e.target.value as Recency;
              setAllFilters((prev) => ({ ...prev, offered }));
            }}
          >
            {RECENCY_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="cp-filter-actions">
          <ResetPill
            onClick={() => {
              setQuery("");
              setAllFilters(EMPTY_ALL_TIME);
            }}
          />
        </div>
      </div>
      {showProfs && profResults.length > 0 && (
        <div className="cp-prof-results">
          <h3 className="cp-dept-h">Professors</h3>
          <ProfessorCards profs={profResults} field="department" />
        </div>
      )}
      <p className="cp-count">
        {resultsLoaded &&
          (scopeTotal === undefined
            ? `${plural(resultTotal, "course")} listed`
            : `${resultTotal} of ${plural(scopeTotal, "course")} listed`)}
        {resultsLoaded && searching && " (searching…)"}
        {!resultsLoaded && <InlineSkeleton width="11rem" />}
        {resultsLoaded && ". Full data is available from Fall 2022 onwards."}
      </p>
      {!resultsLoaded && <RowSkeletons count={10} />}
      <ul className={refreshing ? "cp-list cp-list--stale" : "cp-list"}>
        {results.map((r) => (
          <RowShell
            key={r.crseID}
            crseID={r.crseID}
            listings={r.listings}
            title={r.title}
            strm={r.lastOffered && r.lastOffered.strm}
            tags={<DreqBadges dreqs={courseDreqs(r)} />}
            idPrefix="cp-all"
            mine={{}}
            meta={
              r.lastOffered
                ? offeredText(r.lastOffered.strm, r.lastOffered.label)
                : "Not offered in our data"
            }
            row={rows.rowProps(
              `search:${r.crseID}`,
              r.crseID,
              r.lastOffered && r.lastOffered.strm
            )}
          />
        ))}
      </ul>
      {resultTotal > results.length && (
        <button
          type="button"
          className="cp-pill cp-more"
          disabled={searching}
          onClick={loadMoreResults}
        >
          Show more ({resultTotal - results.length} left)
        </button>
      )}
    </>
  );

  const filterControls = (suffix: string, docked = false) => {
    const open = docked || moreOpen;
    return (
      <>
        <SearchBar
          id={`cp-search-term${suffix}`}
          className="cp-search"
          value={filters.q}
          onChange={(v) => setFilter("q", v)}
          onSubmit={blurSearch}
          placeholder={`Search ${
            termLabel || "this semester"
          } by title, code, instructor${
            hasDescriptions ? " or description" : ""
          }`}
        />
        <div
          className={
            open ? "cp-filter-grid" : "cp-filter-grid cp-filter-grid--closed"
          }
        >
          <div className={open ? "cp-filters cp-filters--open" : "cp-filters"}>
            <Combobox
              id={`cp-subject${suffix}`}
              label="Subject"
              placeholder="All subjects"
              className="cp-combo--subject"
              showValue
              options={subjects}
              value={filters.subject}
              onChange={(v) => setFilter("subject", v)}
            />
            <Combobox
              id={`cp-component${suffix}`}
              label="Component"
              placeholder="Any"
              className="cp-combo--component"
              showValue
              options={components}
              value={filters.component}
              onChange={(v) => setFilter("component", v)}
            />
            <div className="cp-times">
              <label className="cp-field">
                <span>Earliest start</span>
                <select
                  value={filters.start}
                  onChange={(e) => setFilter("start", e.target.value)}
                >
                  <option value="">Any time</option>
                  {START_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cp-field">
                <span>Latest end</span>
                <select
                  value={filters.end}
                  onChange={(e) => setFilter("end", e.target.value)}
                >
                  <option value="">Any time</option>
                  {END_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <ChipGroup
              label="Meets on"
              options={DAYS.map((d): [string, string] => [d, d])}
              selected={filters.days}
              onToggle={(d) => toggleIn("days", d)}
              className="cp-group--days"
            />
            {docked ? (
              <div className="cp-filter-actions" />
            ) : (
              <div className="cp-filter-actions">
                <span className="cp-pill-slot">
                  <button
                    type="button"
                    className="cp-pill cp-pill-sizer"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    More (9) ▾
                  </button>
                  <button
                    type="button"
                    className={moreOpen ? "cp-pill on" : "cp-pill"}
                    aria-expanded={moreOpen}
                    aria-controls={`cp-more-filters${suffix}`}
                    onClick={() => setMoreOpen(!moreOpen)}
                  >
                    More{moreCount ? ` (${moreCount})` : ""}{" "}
                    <span aria-hidden="true">▾</span>
                  </button>
                </span>
              </div>
            )}
          </div>
          <div
            className="cp-more-filters"
            id={`cp-more-filters${suffix}`}
            inert={!open}
          >
            <ChipGroup
              label="Division"
              options={DIVISION_OPTIONS}
              selected={filters.divisions}
              onToggle={(v) => toggleIn("divisions", v)}
            />
            <ChipGroup
              label="Distribution"
              options={DISTRIBUTION_OPTIONS}
              selected={filters.distributions}
              onToggle={(v) => toggleIn("distributions", v)}
            />
            <ChipGroup
              label="Others"
              options={OTHER_OPTIONS}
              selected={filters.others}
              onToggle={(v) => toggleIn("others", v)}
            />
            <ChipGroup
              label="Level"
              options={LEVEL_OPTIONS}
              selected={filters.levels}
              onToggle={(v) => toggleIn("levels", v)}
            />
            <div className="cp-filter-reset">
              <ResetPill
                onClick={() => {
                  setFilters(EMPTY_FILTERS);
                  setShown(PAGE);
                }}
              />
            </div>
            <div className="cp-filter-checks">
              <label className="cp-check">
                <input
                  type="checkbox"
                  checked={filters.hideCancelled}
                  onChange={(e) => setFilter("hideCancelled", e.target.checked)}
                />
                Hide cancelled
              </label>
              <label className="cp-check">
                <input
                  type="checkbox"
                  checked={filters.hideConflicts}
                  onChange={(e) => setFilter("hideConflicts", e.target.checked)}
                />
                Hide conflicts with my current schedule
              </label>
            </div>
          </div>
        </div>
      </>
    );
  };

  const openIndex = filtered.findIndex(
    (c) => `browse:${c.crseID}` === rows.selectedKey
  );
  const visible = filtered.slice(0, Math.max(shown, openIndex + 1));

  return (
    <>
      <div className="courses-preview">
        <ServiceHeader
          title="Factrak"
          tabs={[
            {
              type: "button",
              id: "browse",
              label: "Catalog",
              active: !page && mode === "browse",
              onClick: () => switchMode("browse"),
            },
            {
              type: "button",
              id: "departments",
              label: "Departments",
              active: !page && mode === "departments",
              onClick: () => switchMode("departments"),
            },
            {
              type: "button",
              id: "recent",
              label: "Recent",
              active: page === "recent",
              onClick: () => navigate(`${coursesPath}/recent`),
            },
            {
              type: "button",
              id: "mine",
              label: "Your courses",
              active: !page && mode === "mine",
              onClick: () => switchMode("mine"),
            },
            {
              type: "button",
              id: "reviews",
              label: "Your reviews",
              active: !page && mode === "reviews",
              onClick: () => switchMode("reviews"),
            },
            {
              type: "button",
              id: "policy",
              label: "Policy",
              active: page === "policy",
              onClick: () => navigate(`${coursesPath}/policy`),
            },
            { to: "/schedulecourses", label: "Classic scheduler" },
          ]}
        />
        <div className="container">
          {pageCrseID && (
            <div className="cp-body">
              <CoursePage
                key={pageCrseID}
                crseID={pageCrseID}
                attributeNames={attributeNames}
              />
            </div>
          )}
          {pageAttr && (
            <div className="cp-body">
              <AttributePage
                key={pageAttr}
                code={pageAttr}
                attributeNames={attributeNames}
                terms={terms}
                loadTerm={loadTerm}
                loadScores={loadScores}
              />
            </div>
          )}
          {pageProfID && (
            <div className="cp-body">
              <ProfessorPage
                key={pageProfID}
                profID={pageProfID}
                terms={terms}
                areas={areas}
                onDepartment={(abbrev) => {
                  switchMode("departments");
                  openDepartment(abbrev);
                }}
              />
            </div>
          )}
          {page === "policy" && <FactrakPolicy />}
          {page === "recent" && (
            <div className="cp-body">
              <RecentReviews />
            </div>
          )}
          <div className="cp-body" hidden={onPage || !!page}>
            {error && (
              <p className="cp-error" role="alert">
                {error}{" "}
                <button
                  type="button"
                  className="cp-link"
                  onClick={() => setError(null)}
                >
                  Dismiss
                </button>
              </p>
            )}

            {mode === "mine" ? (
              <MyCoursesView terms={terms} loadTerm={loadLightTerm} />
            ) : mode === "reviews" ? (
              <MyReviews />
            ) : mode === "browse" && strm === ALL_TERMS ? (
              <>
                {termHeader}
                {allTimeList(true, true)}
              </>
            ) : mode === "browse" ? (
              <>
                {termHeader}
                <div ref={filterAnchor}>{filterControls("")}</div>
                {filtersOffscreen && (
                  <div
                    className={
                      dockOpen
                        ? "cp-filter-dock cp-filter-dock--open"
                        : "cp-filter-dock"
                    }
                  >
                    {dockOpen && (
                      <div
                        className="cp-filter-dock-backdrop"
                        aria-hidden="true"
                        onClick={() => setDockOpen(false)}
                      />
                    )}
                    <div className="cp-filter-dock-bar">
                      <button
                        type="button"
                        className={dockOpen ? "cp-pill on" : "cp-pill"}
                        aria-expanded={dockOpen}
                        aria-controls="cp-filter-dock-panel"
                        onClick={() => setDockOpen(!dockOpen)}
                      >
                        Filters
                        {courses || activeFilters
                          ? ` (${[
                              activeFilters && `${activeFilters} active`,
                              courses && plural(filtered.length, "course"),
                            ]
                              .filter(Boolean)
                              .join(", ")})`
                          : ""}{" "}
                        <span aria-hidden="true">{dockOpen ? "▴" : "▾"}</span>
                      </button>
                    </div>
                    {dockOpen && (
                      <div
                        className="cp-filter-dock-panel"
                        id="cp-filter-dock-panel"
                      >
                        {filterControls("-dock", true)}
                      </div>
                    )}
                  </div>
                )}
                <p className="cp-count">
                  {courses === null || coursesStrm !== strm ? (
                    <InlineSkeleton width="11rem" />
                  ) : (
                    `${filtered.length} of ${plural(courses.length, "course")} in ${termLabel}`
                  )}
                  {courses !== null &&
                    !hasDescriptions &&
                    " (loading descriptions…)"}
                </p>

                {courses === null && <RowSkeletons />}
                <ul
                  className={staleList ? "cp-list cp-list--stale" : "cp-list"}
                >
                  {visible.map((c) => (
                    <CourseRow
                      key={c.crseID}
                      course={c}
                      rating={ratingFor(c)}
                      row={rows.rowProps(
                        `browse:${c.crseID}`,
                        c.crseID,
                        c.strm
                      )}
                    />
                  ))}
                </ul>
                {filtered.length > visible.length && (
                  <button
                    type="button"
                    className="cp-pill cp-more"
                    onClick={() => setShown(visible.length + PAGE)}
                  >
                    Show more ({filtered.length - visible.length} left)
                  </button>
                )}
              </>
            ) : mode === "departments" ? (
              <>
                {termHeader}
                {area ? (
                  <div className="cp-dept">
                    <div className="cp-page-sticky cp-dept-sticky">
                      <button
                        type="button"
                        className="cp-back"
                        onClick={closeDepartment}
                      >
                        <span aria-hidden="true">←</span> All departments
                      </button>
                      <PageTitle prefix={subjectCode(area.abbreviation || "")}>
                        {area.name}
                      </PageTitle>
                    </div>
                    <div className="cp-dept-head">
                      <p className="cp-dept-sub">
                        <AreaBadges area={area} />
                      </p>
                      {(area.catalogURL ||
                        area.curriculumPDFURL ||
                        area.websiteURL) && (
                        <p className="cp-area-links">
                          {area.catalogURL && (
                            <a
                              href={area.catalogURL}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Catalog page
                            </a>
                          )}
                          {area.curriculumPDFURL && (
                            <a
                              href={area.curriculumPDFURL}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Curriculum PDF
                            </a>
                          )}
                          {area.websiteURL && (
                            <a
                              href={area.websiteURL}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Department website
                            </a>
                          )}
                        </p>
                      )}
                    </div>
                    {descParas.length > 0 && (
                      <div className="cp-dept-desc">
                        <p>{descParas[0]}</p>
                        <Collapse open={descOpen}>
                          {descParas.slice(1).map((para) => (
                            <p key={para}>{para}</p>
                          ))}
                        </Collapse>
                        {descParas.length > 1 && (
                          <button
                            type="button"
                            className="cp-dept-more"
                            aria-expanded={descOpen}
                            onClick={() => setDescOpen((o) => !o)}
                          >
                            {descOpen ? "Less" : "More"}
                          </button>
                        )}
                      </div>
                    )}
                    <TabBar
                      label="Department sections"
                      tabs={DEPT_TABS}
                      active={deptTab}
                      onChange={setDeptTab}
                      idPrefix="cp-dept-tab"
                      panelPrefix="cp-dept-tabpanel"
                    />
                    <div
                      className="cp-tabpanel"
                      role="tabpanel"
                      id="cp-dept-tabpanel-courses"
                      aria-labelledby="cp-dept-tab-courses"
                      hidden={deptTab !== "courses"}
                    >
                      {(area.attributes || []).length > 0 && (
                        <div className="cp-dept-groups">
                          <h3 className="cp-dept-h">Course groups</h3>
                          <ul className="cp-attrs">
                            {(area.attributes || []).map((attr) => (
                              <li key={attr.code}>
                                <Link
                                  to={attributePath(
                                    attr.code || "",
                                    strm && strm !== ALL_TERMS
                                      ? strm
                                      : undefined
                                  )}
                                  state={{ fromList: true }}
                                >
                                  {attributeLabel(
                                    attr.code || "",
                                    attributeNames
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {strm === ALL_TERMS ? (
                        allTimeList(false, false)
                      ) : (
                        <>
                          <h3 className="cp-dept-h cp-dept-h--count">
                            {courses === null ? (
                              <InlineSkeleton width="9rem" />
                            ) : (
                              `${plural(
                                (coursesByArea[openArea || ""] || []).length,
                                "course"
                              )}${termLabel ? ` in ${termLabel}` : ""}`
                            )}
                          </h3>
                          {courses === null && <RowSkeletons count={6} />}
                          <ul
                            className={
                              staleList ? "cp-list cp-list--stale" : "cp-list"
                            }
                          >
                            {(coursesByArea[openArea || ""] || []).map((c) => (
                              <CourseRow
                                key={c.crseID}
                                course={c}
                                rating={ratingFor(c)}
                                idPrefix={`cp-area-${openArea}`}
                                row={rows.rowProps(
                                  `departments:${c.crseID}`,
                                  c.crseID,
                                  c.strm
                                )}
                              />
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                    <div
                      className="cp-tabpanel cp-dept-panel"
                      role="tabpanel"
                      id="cp-dept-tabpanel-professors"
                      aria-labelledby="cp-dept-tab-professors"
                      hidden={deptTab !== "professors"}
                    >
                      {deptProfs === null ? (
                        <DeptProfsSkeleton />
                      ) : (
                        <ProfessorCards profs={deptProfs} field="title" />
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {strm !== ALL_TERMS && (
                      <div className="cp-count-row cp-dept-checks">
                        <label className="cp-check cp-check--compact">
                          <input
                            type="checkbox"
                            checked={hideEmpty}
                            onChange={(e) => setHideEmpty(e.target.checked)}
                          />
                          Hide areas with no courses this semester
                        </label>
                      </div>
                    )}
                    <ul className="cp-dept-grid">
                      {listedAreas.map((a) => {
                        const abbrev = a.abbreviation || "";
                        const count = (coursesByArea[abbrev] || []).length;
                        return (
                          <li key={abbrev}>
                            <button
                              type="button"
                              id={`cp-dept-${abbrev}`}
                              className="cp-dept-card"
                              onClick={() => openDepartment(abbrev)}
                            >
                              <span className="cp-dept-card-name">
                                <span className="cp-page-prefix">
                                  {subjectCode(abbrev)}
                                </span>
                                {a.name}
                              </span>
                              {(areaKinds(a).length > 0 || !a.catalogURL) && (
                                <span className="cp-dept-card-tags">
                                  <AreaBadges area={a} />
                                </span>
                              )}
                              {strm !== ALL_TERMS && (
                                <span className="cp-dept-card-count">
                                  {courses === null
                                    ? "…"
                                    : plural(count, "course")}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
};

const loadMotionFeatures = () =>
  import("./motionFeatures").then((mod) => mod.default);

const CoursesPreviewWithMyCourses = ({ page }: { page?: ExtraPage }) => {
  const wso = useAppSelector(getWSO);
  const myCourses = useMyCoursesState(wso);
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadMotionFeatures} strict>
        <MyCoursesContext.Provider value={myCourses}>
          <CoursesPreview page={page} />
        </MyCoursesContext.Provider>
      </LazyMotion>
    </MotionConfig>
  );
};

export default CoursesPreviewWithMyCourses;
