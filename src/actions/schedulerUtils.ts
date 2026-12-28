import {
  SUBMENU_CHANGE,
  CHANGE_SEMESTER,
  CHANGE_TIME_FORMAT,
  CHANGE_ORIENTATION,
  UPDATE_STATE,
} from "../constants/actionTypes";
import type { SchedulerUtilState } from "../reducers/schedulerUtils";

const doSubmenuChange = (newState: string) =>
  ({
    type: SUBMENU_CHANGE,
    newState,
  }) as const;

const changeSem = (semester: number) =>
  ({
    type: CHANGE_SEMESTER,
    semester,
  }) as const;

const changeTimeFormat = (twelveHour: boolean) =>
  ({
    type: CHANGE_TIME_FORMAT,
    twelveHour,
  }) as const;

const changeOrientation = (horizontal: boolean) =>
  ({
    type: CHANGE_ORIENTATION,
    horizontal,
  }) as const;

const doUpdateSchedulerState = (newState: Partial<SchedulerUtilState>) =>
  ({
    type: UPDATE_STATE,
    newState,
  }) as const;

export type SchedulerUtilAction = ReturnType<
  | typeof doSubmenuChange
  | typeof changeSem
  | typeof changeTimeFormat
  | typeof changeOrientation
  | typeof doUpdateSchedulerState
>;

export {
  changeOrientation,
  changeSem,
  changeTimeFormat,
  doSubmenuChange,
  doUpdateSchedulerState,
};
