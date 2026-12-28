import type { Reducer } from "@reduxjs/toolkit";
import {
  SUBMENU_CHANGE,
  CHANGE_SEMESTER,
  CHANGE_TIME_FORMAT,
  CHANGE_ORIENTATION,
  UPDATE_STATE,
} from "../constants/actionTypes";
import type { SchedulerUtilAction } from "../actions/schedulerUtils";

export type SchedulerUtilState = {
  active: string;
  semester: number;
  twelveHour: boolean;
  horizontal: boolean;
};

type Action<T extends SchedulerUtilAction["type"]> = Extract<
  SchedulerUtilAction,
  { type: T }
>;

const INITIAL_STATE: SchedulerUtilState = {
  active: "Timetable",
  semester: 0,
  twelveHour: true,
  horizontal: false,
};

const changeActive = (
  state: SchedulerUtilState,
  action: Action<typeof SUBMENU_CHANGE>
) => {
  return { ...state, active: action.newState };
};

const changeSemester = (
  state: SchedulerUtilState,
  action: Action<typeof CHANGE_SEMESTER>
) => {
  return { ...state, semester: action.semester };
};

const changeTimeFormat = (
  state: SchedulerUtilState,
  action: Action<typeof CHANGE_TIME_FORMAT>
) => {
  return { ...state, twelveHour: action.twelveHour };
};

const changeOrientation = (
  state: SchedulerUtilState,
  action: Action<typeof CHANGE_ORIENTATION>
) => {
  return { ...state, horizontal: action.horizontal };
};

const updateState = (
  state: SchedulerUtilState,
  action: Action<typeof UPDATE_STATE>
) => {
  return { ...state, ...action.newState };
};

function schedulerUtilReducer(
  state: SchedulerUtilState = INITIAL_STATE,
  action: SchedulerUtilAction
): SchedulerUtilState {
  switch (action.type) {
    case SUBMENU_CHANGE:
      return changeActive(state, action);
    case CHANGE_SEMESTER:
      return changeSemester(state, action);
    case CHANGE_TIME_FORMAT:
      return changeTimeFormat(state, action);
    case CHANGE_ORIENTATION:
      return changeOrientation(state, action);
    case UPDATE_STATE:
      return updateState(state, action);
    default:
      return state;
  }
}

export default schedulerUtilReducer as Reducer<SchedulerUtilState>;
