import {
  COURSE_ADD,
  COURSE_REMOVE,
  COURSE_HIDE,
  COURSE_UNHIDE,
  SEARCH_COURSE,
  LOAD_COURSES,
  RESET_LOAD,
  TOGGLE_SEM,
  TOGGLE_DIST,
  TOGGLE_DIV,
  TOGGLE_OTHERS,
  TOGGLE_CONFLICT,
  TOGGLE_LEVEL,
  TOGGLE_TYPE,
  TOGGLE_REMOTE,
  UPDATE_START,
  UPDATE_END,
  RESET_FILTERS,
  REMOVE_SEMESTER_COURSES,
  LOAD_CATALOG,
  LOAD_HISTORICAL_CATALOG_YEAR,
  TOGGLE_FACTRAK_SCORE_DISPLAY,
  TOGGLE_INCLUDE_FACTRAK_NO_SCORES,
  SET_MIN_FACTRAK_SCORE,
} from "../constants/actionTypes";
import type { Catalog, CatalogCourse } from "../lib/scheduler";

/**
 * Action to add a course to the user's schedule.
 *
 * @param course - Course to be added.
 */
const doAddCourse = (course: CatalogCourse) =>
  ({
    type: COURSE_ADD,
    course,
  }) as const;

/**
 * Action to remove a course from the user's schedule.
 *
 * @param course - Course to be removed.
 */
const doRemoveCourse = (course: CatalogCourse) =>
  ({
    type: COURSE_REMOVE,
    course,
  }) as const;

/**
 * Action to set a course as hidden in the schedule.
 *
 * @param course - Course to be hidden.
 */
const doHideCourse = (course: CatalogCourse) =>
  ({
    type: COURSE_HIDE,
    course,
  }) as const;

/**
 * Action to set a course as not hidden in the schedule.
 *
 * @param course - Course to be unhidden.
 */
const doUnhideCourse = (course: CatalogCourse) =>
  ({
    type: COURSE_UNHIDE,
    course,
  }) as const;

const doSearchCourse = (param: string | undefined = undefined) =>
  ({
    type: SEARCH_COURSE,
    param,
  }) as const;

const doLoadCourses = (newLoadGroup: number) =>
  ({
    type: LOAD_COURSES,
    newLoadGroup,
  }) as const;

const doLoadCatalog = (catalog: Catalog) =>
  ({
    type: LOAD_CATALOG,
    catalog,
  }) as const;

const doResetLoad = () =>
  ({
    type: RESET_LOAD,
  }) as const;

const doToggleSem = (index: number) =>
  ({
    type: TOGGLE_SEM,
    index,
  }) as const;

const doToggleRemote = (index: number) =>
  ({
    type: TOGGLE_REMOTE,
    index,
  }) as const;

const doToggleDist = (index: number) =>
  ({
    type: TOGGLE_DIST,
    index,
  }) as const;

const doToggleDiv = (index: number) =>
  ({
    type: TOGGLE_DIV,
    index,
  }) as const;

const doToggleOthers = (index: number) =>
  ({
    type: TOGGLE_OTHERS,
    index,
  }) as const;

const doToggleConflict = () =>
  ({
    type: TOGGLE_CONFLICT,
  }) as const;

const doToggleLevel = (index: number) =>
  ({
    type: TOGGLE_LEVEL,
    index,
  }) as const;

const doToggleType = (index: number) =>
  ({
    type: TOGGLE_TYPE,
    index,
  }) as const;

const doToggleFactrakScoreDisplay = () =>
  ({
    type: TOGGLE_FACTRAK_SCORE_DISPLAY,
  }) as const;

const doToggleIncludeFactrakNoScores = () =>
  ({
    type: TOGGLE_INCLUDE_FACTRAK_NO_SCORES,
  }) as const;

const doSetMinFactrakScore = (score: string) =>
  ({
    type: SET_MIN_FACTRAK_SCORE,
    score,
  }) as const;

const doUpdateStart = (time: string) =>
  ({
    type: UPDATE_START,
    time,
  }) as const;

const doUpdateEnd = (time: string) =>
  ({
    type: UPDATE_END,
    time,
  }) as const;

const doResetFilters = () =>
  ({
    type: RESET_FILTERS,
  }) as const;

const doRemoveSemesterCourses = (semester: string) =>
  ({
    type: REMOVE_SEMESTER_COURSES,
    semester,
  }) as const;

// fetch catalogs from previous years
const doLoadHistoricalCatalogYear = (year: number, catalog: Catalog) =>
  ({
    type: LOAD_HISTORICAL_CATALOG_YEAR,
    year,
    catalog,
  }) as const;

export {
  doAddCourse,
  doRemoveCourse,
  doHideCourse,
  doUnhideCourse,
  doSearchCourse,
  doLoadCourses,
  doResetLoad,
  doToggleConflict,
  doToggleDist,
  doToggleDiv,
  doToggleLevel,
  doToggleOthers,
  doToggleSem,
  doToggleType,
  doToggleRemote,
  doToggleFactrakScoreDisplay,
  doToggleIncludeFactrakNoScores,
  doUpdateEnd,
  doUpdateStart,
  doResetFilters,
  doRemoveSemesterCourses,
  doLoadCatalog,
  doLoadHistoricalCatalogYear,
  doSetMinFactrakScore,
};

export type CourseAction = ReturnType<
  | typeof doAddCourse
  | typeof doRemoveCourse
  | typeof doHideCourse
  | typeof doUnhideCourse
  | typeof doSearchCourse
  | typeof doLoadCourses
  | typeof doResetLoad
  | typeof doToggleConflict
  | typeof doToggleDist
  | typeof doToggleDiv
  | typeof doToggleLevel
  | typeof doToggleOthers
  | typeof doToggleSem
  | typeof doToggleType
  | typeof doToggleRemote
  | typeof doToggleFactrakScoreDisplay
  | typeof doToggleIncludeFactrakNoScores
  | typeof doUpdateEnd
  | typeof doUpdateStart
  | typeof doResetFilters
  | typeof doRemoveSemesterCourses
  | typeof doLoadCatalog
  | typeof doLoadHistoricalCatalogYear
  | typeof doSetMinFactrakScore
>;
