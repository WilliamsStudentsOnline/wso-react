import {
  CoursesInstructorResponse,
  CoursesMeetingResponse,
  CoursesProfessorCourseResponse,
  CoursesSectionResponse,
  CoursesTermCourseResponse,
  ModelsFactrakSurveyAvgRatings,
} from "wso-api-client/lib/services/types";
import { MyCourse, termOf } from "./MyCourses";

type HasListings = { listings?: Array<{ code?: string }> };

export const hasMultipleCodes = (sections: Array<{ code?: string }> = []) =>
  new Set(sections.map((s) => s.code).filter(Boolean)).size > 1;

export const sectionName = (
  s: { component?: string; section?: string; code?: string },
  withCode = false
) => {
  const name = `${s.component || ""} ${s.section || ""}`.trim();
  return withCode && s.code ? `${name} (${s.code})` : name;
};

let currentStrm: number | undefined;

export const setCurrentStrm = (strm?: number) => {
  currentStrm = strm;
};

const isPastTerm = (strm?: number) =>
  !!strm && !!currentStrm && strm < currentStrm;

const SUMMER = [5, 6, 7];

export const canReviewTerm = (strm?: number) =>
  isPastTerm(strm) ||
  (!!strm &&
    strm === currentStrm &&
    !(strm % 10 === 1 && SUMMER.includes(new Date().getMonth())));

export const codes = (c: HasListings) =>
  (c.listings || []).map((l) => l.code || "").filter(Boolean);

export const firstCode = (c: HasListings) => codes(c)[0] || "";

export const byFirstCode = (a: HasListings, b: HasListings) =>
  firstCode(a).localeCompare(firstCode(b));

export const plural = (n: number, word: string) =>
  `${n} ${n === 1 ? word : `${word}s`}`;

const instructorNames = (sections: CoursesSectionResponse[] = []) => {
  const names: string[] = [];
  sections.forEach((s) =>
    (s.instructors || []).forEach((i) => {
      if (i.name && !names.includes(i.name)) names.push(i.name);
    })
  );
  return names;
};

export const uniqueInstructors = (sections: CoursesSectionResponse[] = []) => {
  const seen = new Set<string>();
  const out: CoursesInstructorResponse[] = [];
  sections.forEach((s) =>
    (s.instructors || []).forEach((i) => {
      const key = i.userID ? `u${i.userID}` : `n${i.name}`;
      if (!i.name || seen.has(key)) return;
      seen.add(key);
      out.push(i);
    })
  );
  return out;
};

const to12h = (time?: string) => {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
};

export const meetingSummary = (sections: CoursesSectionResponse[] = []) => {
  const first = sections.find((s) => (s.meetings || []).length > 0);
  if (!first || !first.meetings) return "";
  return first.meetings
    .map((m) =>
      [m.days, m.start && m.end ? `${to12h(m.start)}–${to12h(m.end)}` : ""]
        .filter(Boolean)
        .join(" ")
    )
    .join(", ");
};

export const normalizeDays = (days?: string) => {
  if (!days || days === "TBA") return "";
  if (days === "M-F") return "MTWRF";
  return days;
};

const courseDays = (sections: CoursesSectionResponse[] = []) =>
  sections
    .map((s) => (s.meetings || []).map((m) => normalizeDays(m.days)).join(""))
    .join("");

const COMPONENT_NAMES: Record<string, string> = {
  LEC: "Lecture",
  SEM: "Seminar",
  LAB: "Laboratory",
  TUT: "Tutorial",
  STU: "Studio",
  IND: "Independent Study",
  HON: "Honors",
  CON: "Conference",
  LSN: "Lesson",
  RSC: "Research",
  INT: "Internship",
  TVL: "Travel",
};

export const RENAMED_SUBJECTS: Record<string, string> = {
  WGST: "WGSS",
  ASST: "ASIA",
};

export const subjectCode = (abbrev: string) =>
  RENAMED_SUBJECTS[abbrev] || abbrev;

export const EXTRA_SUBJECT_NAMES: Record<string, string> = {
  AAS: "Asian American Studies",
  CAOS: "Coastal and Ocean Studies",
  SILP: "Self-Instructed Language Program",
  WSP: "Winter Study Program",
  SPEC: "Special",
  CLIA: "Center for Learning in Action",
  CCE: "Center for Career Exploration",
  CMAJ: "Contract Major",
  ZPED: "Physical Education",
  CRHE: "Critical Languages: Hebrew",
  CRHI: "Critical Languages: Hindi-Urdu",
  CRKO: "Critical Languages: Korean",
  CRPE: "Critical Languages: Persian",
  CRPO: "Critical Languages: Portuguese",
  CRSL: "Critical Languages: American Sign Language",
  CRSW: "Critical Languages: Swahili",
};

export const componentName = (code: string) => COMPONENT_NAMES[code] || code;

export const componentLabel = (code: string) =>
  COMPONENT_NAMES[code] ? `${code} (${COMPONENT_NAMES[code]})` : code;

export const padTime = (time?: string) =>
  time && /^\d:/.test(time) ? `0${time}` : time || "";

export type Filters = {
  q: string;
  subject: string;
  component: string;
  divisions: string[];
  distributions: string[];
  others: string[];
  levels: number[];
  start: string;
  end: string;
  days: string[];
  hideCancelled: boolean;
  hideConflicts: boolean;
};

export const EMPTY_FILTERS: Filters = {
  q: "",
  subject: "",
  component: "",
  divisions: [],
  distributions: [],
  others: [],
  levels: [],
  start: "",
  end: "",
  days: [],
  hideCancelled: true,
  hideConflicts: false,
};

export const advancedFilterCount = (f: Filters) =>
  [f.divisions, f.distributions, f.others, f.levels].filter(
    (group) => group.length > 0
  ).length;

export const activeFilterCount = (f: Filters) =>
  [f.q, f.subject, f.component, f.start, f.end].filter(Boolean).length +
  (f.days.length ? 1 : 0) +
  advancedFilterCount(f);

type Slot = { day: string; start: string; end: string };

const slotsOf = (meetings: CoursesMeetingResponse[] = []) =>
  meetings.reduce<Slot[]>((all, m) => {
    const start = padTime(m.start);
    const end = padTime(m.end);
    if (!start || !end) return all;
    normalizeDays(m.days)
      .split("")
      .forEach((day) => all.push({ day, start, end }));
    return all;
  }, []);

const overlaps = (a: Slot[], b: Slot[]) =>
  a.some((x) =>
    b.some((y) => x.day === y.day && x.start < y.end && y.start < x.end)
  );

export const scheduledSlots = (
  entries: MyCourse[],
  strm: number | null
): Slot[] =>
  entries
    .filter((e) => !e.hidden && strm !== null && termOf(e)?.strm === strm)
    .reduce<Slot[]>(
      (all, e) =>
        (e.sections || []).reduce(
          (acc, s) => acc.concat(slotsOf(s.meetings)),
          all
        ),
      []
    );

const conflictsWithSchedule = (c: CoursesTermCourseResponse, slots: Slot[]) => {
  const offered = (c.sections || []).filter((s) => s.status !== "cancelled");
  return (
    offered.length > 0 &&
    offered.every((s) => overlaps(slotsOf(s.meetings), slots))
  );
};

type FilterableCourse = CoursesTermCourseResponse;

// subject code -> department name (e.g. CSCI -> Computer Science)
export type SubjectNames = Record<string, string>;

// strongest first; codes also match without the space (e.g. csci134) and by department name
const searchFields = (c: FilterableCourse, names: SubjectNames = {}) =>
  [
    codes(c)
      .map((code) => {
        const subject = code.split(" ")[0];
        return `${code} ${code.replace(/\s+/g, "")} ${names[subject] || ""}`;
      })
      .join(" "),
    c.title || "",
    instructorNames(c.sections).join(" "),
    `${c.shortDescription || ""} ${c.description || ""}`,
  ].map((field) => field.toLowerCase());

const queryWords = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

const FIELD_WEIGHTS = [1000, 100, 10, 1];

// each word scores its strongest field, like the classic scheduler
export const searchScore = (
  c: FilterableCourse,
  q: string,
  names?: SubjectNames
) => {
  const fields = searchFields(c, names);
  return queryWords(q).reduce((score, word) => {
    const i = fields.findIndex((field) => field.includes(word));
    return i === -1 ? score : score + FIELD_WEIGHTS[i];
  }, 0);
};

export const matchesFilters = (
  c: FilterableCourse,
  f: Filters,
  schedule?: { slots: Slot[]; crseIDs: Set<string> },
  names?: SubjectNames
) => {
  const sections = c.sections || [];
  const liveSections = sections.filter((s) => s.status !== "cancelled");

  if (f.hideCancelled && c.status === "cancelled") return false;
  if (
    f.hideConflicts &&
    schedule &&
    schedule.slots.length &&
    !(c.crseID && schedule.crseIDs.has(c.crseID)) &&
    conflictsWithSchedule(c, schedule.slots)
  )
    return false;
  if (f.subject && !(c.listings || []).some((l) => l.subject === f.subject))
    return false;
  if (f.component && !sections.some((s) => s.component === f.component))
    return false;

  const flags = c as unknown as Record<string, unknown>;
  const anyFlag = (keys: string[]) => keys.some((k) => !!flags[k]);
  if (f.divisions.length && !anyFlag(f.divisions)) return false;
  if (f.distributions.length && !anyFlag(f.distributions)) return false;
  if (f.others.length && !anyFlag(f.others)) return false;

  if (
    f.levels.length &&
    !(c.listings || []).some(
      (l) =>
        typeof l.number === "number" &&
        f.levels.includes(Math.floor(l.number / 100))
    )
  )
    return false;

  if (f.start || f.end) {
    const meetings = liveSections
      .map((s) => s.meetings || [])
      .reduce<CoursesMeetingResponse[]>((all, m) => all.concat(m), []);
    if (
      meetings.some(
        (m) =>
          (f.start && m.start && padTime(m.start) < f.start) ||
          (f.end && m.end && padTime(m.end) > f.end)
      )
    )
      return false;
  }

  if (f.days.length) {
    const days = courseDays(liveSections);
    if (!f.days.some((d) => days.includes(d))) return false;
  }

  if (f.q.trim()) {
    const text = searchFields(c, names).join(" ");
    return queryWords(f.q).every((word) => text.includes(word));
  }
  return true;
};

export const WRITING_LABEL = "WS";
export const DPE_LABEL = "DPE";
export const QFR_LABEL = "QFR";

type DreqKey = "div1" | "div2" | "div3" | "dpe" | "qfr" | "wac";
export type Dreq = {
  key: DreqKey;
  kind: "div" | "dist";
  badge: string;
  attr: string;
  notesKey?: "dpeNotes" | "qfrNotes" | "wacNotes";
  notesLabel?: string;
  codes?: string[];
  merged?: Dreq[];
};
const DREQS: Dreq[] = [
  {
    key: "div1",
    kind: "div",
    badge: "I",
    attr: "DIV_D1",
  },
  {
    key: "div2",
    kind: "div",
    badge: "II",
    attr: "DIV_D2",
  },
  {
    key: "div3",
    kind: "div",
    badge: "III",
    attr: "DIV_D3",
  },
  {
    key: "dpe",
    kind: "dist",
    badge: DPE_LABEL,
    attr: "DPE_DPE",
    notesKey: "dpeNotes",
    notesLabel: "DPE Notes",
  },
  {
    key: "qfr",
    kind: "dist",
    badge: QFR_LABEL,
    attr: "QFR_QFR",
    notesKey: "qfrNotes",
    notesLabel: "QFR Notes",
  },
  {
    key: "wac",
    kind: "dist",
    badge: WRITING_LABEL,
    attr: "WAC_WAC",
    notesKey: "wacNotes",
    notesLabel: "WAC Notes",
  },
];

type ByCode = Array<{ code?: string } & Partial<Record<DreqKey, boolean>>>;

const dreqsByCode = (
  c: Partial<Record<DreqKey, boolean>> & { byCode?: ByCode }
): Dreq[] => {
  const byCode = c.byCode && c.byCode.length > 1 ? c.byCode : undefined;
  return DREQS.filter((d) => c[d.key]).map((d) => {
    if (!byCode) return d;
    const given = byCode.filter((b) => b[d.key]);
    if (given.length === byCode.length) return d;
    const codes = given.map((b) => b.code || "").filter(Boolean);
    return codes.length ? { ...d, codes } : d;
  });
};

const base = (d: Dreq) => DREQS.find((x) => x.key === d.key) || d;

export const courseDreqs = (
  c: Partial<Record<DreqKey, boolean>> & { byCode?: ByCode }
): Dreq[] => {
  const all = dreqsByCode(c);
  const divs = all.filter((d) => d.kind === "div");
  const coded = divs.filter((d) => d.codes);
  const split = coded.length >= 2 ? coded : divs;
  if (split.length < 2) return all;
  const merged: Dreq = {
    ...split[0],
    badge: split.map((d) => d.badge).join("/"),
    merged: split,
  };
  return all
    .filter((d) => !split.includes(d))
    .concat(merged)
    .sort((a, b) => DREQS.indexOf(base(a)) - DREQS.indexOf(base(b)));
};

export const codeDreqs = (c: { byCode?: ByCode }, code?: string) =>
  dreqsByCode(c).filter((d) => d.codes && code && d.codes.includes(code));

// cross-listings of one class come back as separate sections
export const groupCrossListed = <
  S extends {
    component?: string;
    section?: string;
    status?: string;
    meetings?: unknown[];
    instructors?: unknown[];
  },
>(
  sections: S[]
) => {
  const groups = new Map<string, S[]>();
  sections.forEach((s) => {
    const key = JSON.stringify([
      s.component,
      s.section,
      s.status,
      s.meetings || [],
      s.instructors || [],
    ]);
    const group = groups.get(key);
    if (group) group.push(s);
    else groups.set(key, [s]);
  });
  return [...groups.values()];
};

export const groupDreqs = (
  c: Partial<Record<DreqKey, boolean>> & { byCode?: ByCode },
  groupCodes: string[],
  allCodes: string[]
) => {
  if (allCodes.every((code) => groupCodes.includes(code))) {
    return courseDreqs(c).filter((d) => d.codes || d.merged);
  }
  const seen = new Set<string>();
  return groupCodes
    .flatMap((code) => codeDreqs(c, code))
    .filter((d) => !seen.has(d.key) && !!seen.add(d.key));
};

export type AttributeNames = Record<string, string>;

export const attributeLabel = (code: string, names: AttributeNames = {}) =>
  names[code] || code;

const CONSENT_LABELS: Record<string, string> = {
  N: "No consent",
  I: "Instructor consent",
  D: "Department consent",
};

export const catalogYearOf = (strm?: number) =>
  typeof strm === "number" ? Math.floor(strm / 10) : undefined;

export const liveSections = (sections: CoursesSectionResponse[] = []) => {
  const live = sections.filter((s) => s.status !== "cancelled");
  return live.length ? live : sections;
};

export const mainSections = (sections: CoursesSectionResponse[] = []) => {
  const main = sections.filter((s) => s.component !== "LAB");
  return main.length ? main : sections;
};

export const pickableSections = (
  sections: CoursesSectionResponse[] = [],
  main = false
) => {
  const list = liveSections(sections).filter((s) => s.classNbr);
  return main ? mainSections(list) : list;
};

const limitText = (sections: CoursesSectionResponse[]) => {
  const byComponent: Array<[string, number[]]> = [];
  sections.forEach((s) => {
    if (s.enrollmentLimit == null) return;
    const comp = s.component || "";
    let entry = byComponent.find(([c]) => c === comp);
    if (!entry) {
      entry = [comp, []];
      byComponent.push(entry);
    }
    if (!entry[1].includes(s.enrollmentLimit)) entry[1].push(s.enrollmentLimit);
  });
  return byComponent
    .map(([comp, limits], i) => {
      const value = limits.join(",");
      if (i === 0) return value;
      const name = componentName(comp).toLowerCase();
      return `${value}/${name === "laboratory" ? "lab" : name}`;
    })
    .join(";");
};

export const meetingText = (m: CoursesMeetingResponse) =>
  !m.days || m.days === "TBA" || !m.start
    ? "TBA"
    : `${m.days} ${to12h(m.start)}–${to12h(m.end)}`;

export const meetingsText = (meetings: CoursesMeetingResponse[] = []) =>
  meetings
    .filter((m) => m.days && m.days !== "TBA" && m.start)
    .map(meetingText)
    .join(", ");

export const consentLabel = (consent?: string) =>
  (consent && CONSENT_LABELS[consent]) || consent || "";

type ClassFactSource = {
  classFormat?: string;
  components?: string;
  passFail?: boolean;
  fifthCourse?: boolean;
  sections?: CoursesSectionResponse[];
};

export const classFacts = (detail: ClassFactSource) => {
  const live = liveSections(detail.sections);
  const primary = live[0];
  const facts: Array<[string, string | number | undefined]> = [
    ["Format", detail.classFormat || detail.components],
    ["Limit", limitText(live)],
    ["Expected", primary && primary.expectedEnrollment],
    [
      "Grading",
      `${detail.passFail ? "yes" : "no"} pass/fail option, ${
        detail.fifthCourse ? "yes" : "no"
      } fifth course option`,
    ],
    ["Consent", primary && consentLabel(primary.consent)],
  ];
  return facts.filter(([, v]) => v !== undefined && v !== null && v !== "");
};

export const coursesPath = "/factrak";

const seasonLabel = (season?: string) =>
  (season || "")
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export const coursePagePath = (
  crseID: string,
  strm?: number,
  professorID?: number
) => {
  const query = [
    strm ? `term=${strm}` : "",
    professorID ? `prof=${professorID}` : "",
  ].filter(Boolean);
  return `${coursesPath}/course/${encodeURIComponent(crseID)}${
    query.length ? `?${query.join("&")}` : ""
  }`;
};

export const attributePath = (code: string, strm?: number) =>
  `${coursesPath}/attribute/${encodeURIComponent(code)}${
    strm ? `?term=${strm}` : ""
  }`;

export type TermLoader = (
  strm: number,
  full: boolean
) => Promise<{ courses: CoursesTermCourseResponse[] }>;

const SEASON_TERM: Record<string, number> = {
  fall: 1,
  "winter-study": 2,
  spring: 3,
};
const strmForSemester = (season?: string, year?: number) => {
  const term = season ? SEASON_TERM[season] : undefined;
  if (!term || !year) return undefined;
  const ay = season === "fall" ? year + 1 : year;
  return (Math.floor(ay / 1000) - 1) * 1000 + (ay % 100) * 10 + term;
};

export const reviewCoursePath = (r: {
  canonicalCourse?: { crseID?: string };
  semesterSeason?: string;
  semesterYear?: number;
}) => {
  const crseID = r.canonicalCourse && r.canonicalCourse.crseID;
  return crseID
    ? coursePagePath(crseID, strmForSemester(r.semesterSeason, r.semesterYear))
    : undefined;
};

export const professorPath = (userID: number) =>
  `${coursesPath}/professor/${userID}`;

export const hasRatings = (r?: ModelsFactrakSurveyAvgRatings) =>
  !!r &&
  Object.keys(r).some(
    (k) => k.startsWith("num") && !!(r as Record<string, number>)[k]
  );

export const pageScroller = (): HTMLElement =>
  (document.querySelector(".layout-scroll") as HTMLElement | null) ||
  (document.scrollingElement as HTMLElement) ||
  document.documentElement;

export const scrollPageTo = (top: number) => {
  pageScroller().scrollTop = top;
};

export const withDetails = (
  name: string,
  details: Array<string | undefined>
) => {
  const rest = details.filter(Boolean).join(", ");
  return rest ? `${name} (${rest})` : name;
};

export const sectionLabel = (
  s: {
    component?: string;
    section?: string;
    code?: string;
    instructors?: Array<{ name?: string }>;
    meetings?: CoursesMeetingResponse[];
  },
  withCode: boolean
) =>
  withDetails(sectionName(s, withCode), [
    meetingsText(s.meetings),
    (s.instructors || []).map((i) => i.name).join(", "),
  ]);

export const loadSession = (key: string): string | null => {
  try {
    return sessionStorage.getItem(key);
  } catch (e) {
    return null;
  }
};
export const loadLocal = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
};

export const saveLocal = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    return;
  }
};

export const saveSession = (key: string, value: string) => {
  try {
    sessionStorage.setItem(key, value);
  } catch (e) {
    return;
  }
};

export const MODE_KEY = "coursesPreview.mode";

export const savedStrm = (
  key: string,
  terms: Array<{ strm?: number }>,
  allowAll = false,
  load: (key: string) => string | null = loadSession
): number | null => {
  const saved = Number(load(key));
  if (allowAll && load(key) === "0") return 0;
  return saved && terms.some((t) => t.strm === saved) ? saved : null;
};

export const strmLabel = (strm?: number) => {
  if (!strm) return "";
  const yy = Math.floor(strm / 10) % 100;
  const term = strm % 10;
  if (term === 1) return `Fall ${2000 + yy - 1}`;
  if (term === 2) return `Winter Study ${2000 + yy}`;
  return `Spring ${2000 + yy}`;
};

export const offeredText = (strm?: number, label?: string) =>
  `${isPastTerm(strm) ? "Last offered" : "Offered"} ${label || strmLabel(strm)}`;

type TermLike = { strm?: number; label?: string; current?: boolean };

export const currentTerm = <T extends TermLike>(terms: T[]) =>
  terms.find((t) => t.current) || terms[0];

export const termLabelOf = (terms: TermLike[], strm?: number | null) =>
  (terms.find((t) => t.strm === strm) || {}).label;

export const uniqueByStrm = <T extends { strm?: number }>(list: T[]) => {
  const seen = new Set<number>();
  return list.filter((h) => {
    if (!h.strm || seen.has(h.strm)) return false;
    seen.add(h.strm);
    return true;
  });
};

export const lastTaught = (c: CoursesProfessorCourseResponse) =>
  (c.lastTaught as { strm?: number; label?: string }) || {};

export const reviewTerm = (r: {
  semesterSeason?: string;
  semesterYear?: number;
}) =>
  r.semesterSeason
    ? `${seasonLabel(r.semesterSeason)} ${r.semesterYear || ""}`.trim()
    : "";

export const postedDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
      })
    : "";
