import type { SchedulerUtilState } from "../reducers/schedulerUtils";

type State = { schedulerUtilState: SchedulerUtilState };

const getCurrSubMenu = ({ schedulerUtilState }: State) =>
  schedulerUtilState.active;
const getSemester = ({ schedulerUtilState }: State) =>
  schedulerUtilState.semester;
const getTimeFormat = ({ schedulerUtilState }: State) =>
  schedulerUtilState.twelveHour;
const getOrientation = ({ schedulerUtilState }: State) =>
  schedulerUtilState.horizontal;

export { getCurrSubMenu, getSemester, getTimeFormat, getOrientation };
