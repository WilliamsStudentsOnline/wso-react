import { scheduleEvents } from "./scheduleExport";
import { MyCourse } from "./MyCourses";

const course = (days: string, start = "09:00", end = "10:15"): MyCourse => ({
  id: 1,
  title: "Course",
  sections: [
    {
      classNbr: 100,
      code: "CSCI 136",
      component: "LEC",
      meetings: [{ days, start, end, facility: "TCL 202" }],
    },
  ],
});

const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe("scheduleEvents", () => {
  it("starts fall on the first meeting day and ends in Dec", () => {
    const [ev] = scheduleEvents([course("TR")], 1271);
    expect(ymd(ev.date)).toEqual([2026, 9, 8]); // Sep 7 2026 is a Monday
    expect(ev.rrule).toBe(
      "RRULE:FREQ=WEEKLY;UNTIL=20261209T045959Z;BYDAY=TU,TH"
    );
  });

  it("uses the calendar year for winter study and spring", () => {
    const [winter] = scheduleEvents([course("M-F")], 1272);
    expect(ymd(winter.date)).toEqual([2027, 1, 4]); // Jan 3 2027 is a Sunday
    expect(winter.rrule).toContain("UNTIL=20270127T045959Z");
    expect(winter.rrule).toContain("BYDAY=MO,TU,WE,TH,FR");
    const [spring] = scheduleEvents([course("MWF")], 1273);
    expect(ymd(spring.date)).toEqual([2027, 2, 1]);
    expect(spring.rrule).toContain("UNTIL=20270511T045959Z");
  });

  it("skips meetings without days or times", () => {
    expect(scheduleEvents([course("TBA")], 1271)).toHaveLength(0);
    expect(scheduleEvents([course("MW", "", "")], 1271)).toHaveLength(0);
  });
});
