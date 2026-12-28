import type { SchedulerUtilState } from "../reducers/schedulerUtils";

type State = { schedulerUtilState: SchedulerUtilState };

const getCurrSubMenu = ({ schedulerUtilState }: State) =>
  schedulerUtilState.active;
const getNotifications = ({ schedulerUtilState }: State) =>
  schedulerUtilState.notifications;
const getSemester = ({ schedulerUtilState }: State) =>
  schedulerUtilState.semester;
const getTimeFormat = ({ schedulerUtilState }: State) =>
  schedulerUtilState.twelveHour;
const getOrientation = ({ schedulerUtilState }: State) =>
  schedulerUtilState.horizontal;

export {
  getCurrSubMenu,
  getNotifications,
  getSemester,
  getTimeFormat,
  getOrientation,
};
