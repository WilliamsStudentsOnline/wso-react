import {
  doSubmenuChange,
  addNotif,
  removeNotif,
  changeSem,
  changeTimeFormat,
  changeOrientation,
} from "../../actions/schedulerUtils";
import {
  SUBMENU_CHANGE,
  ADD_NOTIF,
  REMOVE_NOTIF,
  CHANGE_SEMESTER,
  CHANGE_TIME_FORMAT,
  CHANGE_ORIENTATION,
} from "../../constants/actionTypes";
import type { Notification } from "../../lib/scheduler";

describe("util action", () => {
  it("changes submenu state", () => {
    const newState = "Catalog";

    const expectedAction = {
      type: SUBMENU_CHANGE,
      newState,
    };
    const action = doSubmenuChange(newState);

    expect(action).toEqual(expectedAction);
  });

  it("adds notifications", () => {
    const notification = {
      type: "SUCCESS",
      title: "Title",
      body: "Body",
    } as unknown as Notification;

    const expectedAction = {
      type: ADD_NOTIF,
      notification,
    };
    const action = addNotif(notification);

    expect(action).toEqual(expectedAction);
  });

  it("removes notifications", () => {
    const notification = {
      type: "SUCCESS",
      title: "Title",
      body: "Body",
    } as unknown as Notification;

    const expectedAction = {
      type: REMOVE_NOTIF,
      notification,
    };
    const action = removeNotif(notification);

    expect(action).toEqual(expectedAction);
  });

  it("changes semester", () => {
    const semester = 1;

    const expectedAction = {
      type: CHANGE_SEMESTER,
      semester,
    };
    const action = changeSem(semester);

    expect(action).toEqual(expectedAction);
  });

  it("changes time format", () => {
    const twelveHour = true;

    const expectedAction = {
      type: CHANGE_TIME_FORMAT,
      twelveHour,
    };
    const action = changeTimeFormat(twelveHour);

    expect(action).toEqual(expectedAction);
  });

  it("toggles scheduler orientation", () => {
    const horizontal = false;
    const expectedAction = {
      type: CHANGE_ORIENTATION,
      horizontal,
    };
    const action = changeOrientation(horizontal);

    expect(action).toEqual(expectedAction);
  });
});
