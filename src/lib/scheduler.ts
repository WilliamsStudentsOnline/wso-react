import dayjs from "dayjs";
import { DATES } from "../constants/constants";

export type Meeting = {
  days: string;
  start: string;
  end: string;
  facility: string;
  facil?: string;
};

export type Instructor = {
  id: number;
  name: string;
};

export type CatalogCourse = {
  year: number;
  semester: string;
  semID: number;
  courseID: string;
  courseDBID?: number;
  department: string;
  number: number;
  section: string;
  sectionType: string;
  peoplesoftNumber: number;
  consent: string;
  gradingBasisDesc: string;
  classType: string;
  titleLong: string;
  titleShort: string;
  instructors: Instructor[] | null;
  meetings: Meeting[] | null;
  courseAttributes: Record<string, boolean>;
  classFormat: string;
  classReqEval: string;
  extraInfo: string;
  prereqs: string;
  departmentNotes: string;
  descriptionSearch: string;
  enrolmentPreferences: string;
  crossListing: string[];
  components: string[];
  factrakScore?: number;
  recommendReviews?: number;
  totalReviews?: number;
  score?: number;
};

export type Catalog = {
  courses: CatalogCourse[];
  crossListings?: Record<string, string[]>;
  updateTime?: string;
};

export type Notification = {
  notifType: string;
  title: string;
  body: string;
};

const ADDED_KEY = "added";

export const loadAddedKeys = (): string | null =>
  localStorage.getItem(ADDED_KEY);

export const saveAddedKeys = (keys: string) => {
  localStorage.setItem(ADDED_KEY, keys);
};

/**
 * Adds `days` to `date`.
 *
 * @param {Date} date - Date to be converted.
 * @param {number} days - number of days to be added.
 */
export const addDays = (date: Date, days: number) => {
  const newDate = new Date(date);
  newDate.setDate(date.getDate() + days);
  return newDate;
};

/**
 * Converts `dateString` into "YYYY-MM-DD" format.
 *
 * **Example**:
 * "20200908" -> "2020-09-08"
 *
 * @param {string} date - Date String to be converted.
 * @return {string} `dateString` in "YYYY-MM-DD" format.
 */
export const RFC3339FormattedDate = (dateString: string) => {
  return dayjs(dateString).format("YYYY-MM-DD");
};

/**
 * Returns a date string equivalent to `dateString` converted
 * up to the next date that is in `daysOfWeekAllowed`. Does
 * nothing if `dateString` has the correct day of week.
 *
 * @param {string} dateString - Date String to be converted.
 * @param {number[]} daysOfWeekAllowed - Days of week allowed for rounding
 *                                       0 represents Sunday, 1 represents
 *                                       Monday, and so on.
 *
 * @return {string} Rounded date string in "YYYYMMDD" format.
 */
export const nextDateWithDay = (
  dateString: string,
  daysOfWeekAllowed: number[]
) => {
  let date = dayjs(dateString);

  if (daysOfWeekAllowed.length === 0) return dateString;
  if (!daysOfWeekAllowed.every((d) => d >= 0 && d < 7)) {
    throw new Error(`Invalid days of week (${daysOfWeekAllowed}) passed in.`);
  }

  while (!daysOfWeekAllowed.includes(date.day())) {
    date = date.add(1, "day");
  }

  return date.format("YYYYMMDD");
};

export const toDayArray = (days: string) => {
  if (days === "M-F") return [1, 2, 3, 4, 5];

  return days.split("").map((day) => {
    switch (day) {
      case "M":
        return 1;
      case "T":
        return 2;
      case "W":
        return 3;
      case "R":
        return 4;
      case "F":
        return 5;
      default:
        return 0;
    }
  });
};

export const dayConversionGCal = (days: string) => {
  if (days === "M-F") return "MO,TU,WE,TH,FR";

  const result: string[] = [];

  days.split("").forEach((day) => {
    switch (day) {
      case "M":
        result.push("MO");
        break;
      case "T":
        result.push("TU");
        break;
      case "W":
        result.push("WE");
        break;
      case "R":
        result.push("TH");
        break;
      case "F":
        result.push("FR");
        break;
      default:
        break;
    }
  });

  return result.join(",");
};

const getDefaultSemesterIndex = () => {
  let result = 0;

  const now = new Date();
  if (
    new Date(RFC3339FormattedDate(DATES.PREREG.WINTER)) < now &&
    now < new Date(RFC3339FormattedDate(DATES.Winter.START))
  ) {
    result = 1;
  } else if (
    addDays(new Date(RFC3339FormattedDate(DATES.PREREG.SPRING)), -14) < now &&
    now < addDays(new Date(RFC3339FormattedDate(DATES.PREREG.FALL)), -14)
  ) {
    result = 2;
  } else {
    result = 0;
  }

  return result;
};

export const DEFAULT_SEMESTER_INDEX = getDefaultSemesterIndex();

export const getCurrentTermSemesterIndex = () => {
  const month = new Date().getMonth();
  if (month === 0) return 1;
  if (month >= 1 && month <= 4) return 2;
  return 0;
};

export const CURRENT_TERM_SEMESTER_INDEX = getCurrentTermSemesterIndex();
