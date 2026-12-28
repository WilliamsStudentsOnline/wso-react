import {
  getCurrSubMenu,
  getSemester,
  getTimeFormat,
  getOrientation,
} from "../../selectors/schedulerUtils";
import type { SchedulerUtilState } from "../../reducers/schedulerUtils";

describe("Utility Selector", () => {
  const INITIAL_STATE = {
    schedulerUtilState: {
      active: "Timetable",
      semester: 2,
      twelveHour: true,
      horizontal: false,
    },
  } as unknown as { schedulerUtilState: SchedulerUtilState };

  it("retrieves semester", () => {
    const expectedSemester = 2;
    const semester = getSemester(INITIAL_STATE);
    expect(semester).toEqual(expectedSemester);
  });

  it("retrieves time format", () => {
    const expectedTwelveHour = true;
    const twelveHour = getTimeFormat(INITIAL_STATE);
    expect(twelveHour).toEqual(expectedTwelveHour);
  });

  it("retrieves active state", () => {
    const expectedActive = "Timetable";
    const active = getCurrSubMenu(INITIAL_STATE);
    expect(active).toEqual(expectedActive);
  });

  it("retrieves Orientation", () => {
    const expectedOrientation = false;
    const orientation = getOrientation(INITIAL_STATE);
    expect(orientation).toEqual(expectedOrientation);
  });
});
