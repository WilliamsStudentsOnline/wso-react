import type { CourseState } from "../reducers/course";
import type { CatalogCourse } from "../lib/scheduler";

type State = { courseState: CourseState };

const isNotHidden =
  (hiddenCourses: CatalogCourse[]) => (course: CatalogCourse) =>
    hiddenCourses.indexOf(course) === -1;
const getFilters = ({ courseState }: State) => courseState.filters;
const getAddedCourses = ({ courseState }: State) => courseState.added;
const getHiddenCourses = ({ courseState }: State) => courseState.hidden;
const getUnhiddenCourses = ({ courseState }: State) => {
  if (!courseState.added) return [];
  if (!courseState.hidden) return courseState.added;
  return courseState.added.filter(isNotHidden(courseState.hidden));
};

const getCatalogUpdateTime = ({ courseState }: State) => {
  return courseState.updateTime;
};

const getSearchedCourses = ({ courseState }: State) => courseState.searched;

const getLoadedCourses = ({ courseState }: State) => {
  const { loadGroup } = courseState;

  if (courseState.searched.length > loadGroup * 50)
    return courseState.searched.slice(0, loadGroup * 50);
  return courseState.searched;
};

const getStartTimes = ({ courseState }: State) => courseState.startTimes;
const getEndTimes = ({ courseState }: State) => courseState.endTimes;
const getCounts = ({ courseState }: State) => courseState.counts;
const getQuery = ({ courseState }: State) => courseState.query;

const getHistoricalCatalogs = ({ courseState }: State) =>
  courseState.historicalCatalogs || {};
const getShowFactrakScore = ({ courseState }: State) =>
  courseState.filters.showFactrakScore;
const getIncludeFactrakNoScores = ({ courseState }: State) =>
  courseState.filters.includeFactrakNoScores;
const getMinFactrakScore = ({ courseState }: State) =>
  courseState.filters.minFactrakScore;

export {
  getAddedCourses,
  getHiddenCourses,
  getUnhiddenCourses,
  getSearchedCourses,
  getLoadedCourses,
  getStartTimes,
  getEndTimes,
  getFilters,
  getCounts,
  getQuery,
  getCatalogUpdateTime,
  getHistoricalCatalogs,
  getShowFactrakScore,
  getIncludeFactrakNoScores,
  getMinFactrakScore,
};
