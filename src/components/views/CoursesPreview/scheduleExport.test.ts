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

const FALL = { startDate: "2026-09-10", endDate: "2026-12-11" };

describe("scheduleEvents", () => {
  it("starts on the first meeting day and repeats through the last class day", () => {
    const [ev] = scheduleEvents([course("TR")], 1271, FALL);
    expect(ymd(ev.date)).toEqual([2026, 9, 10]);
    expect(ev.rrule).toBe(
      "RRULE:FREQ=WEEKLY;UNTIL=20261212T045959Z;BYDAY=TU,TH"
    );
    const [mwf] = scheduleEvents([course("MWF")], 1271, FALL);
    expect(ymd(mwf.date)).toEqual([2026, 9, 11]);
  });

  it("handles winter study meeting every weekday", () => {
    const [winter] = scheduleEvents([course("M-F")], 1272, {
      startDate: "2027-01-05",
      endDate: "2027-01-29",
    });
    expect(ymd(winter.date)).toEqual([2027, 1, 5]);
    expect(winter.rrule).toContain("UNTIL=20270130T045959Z");
    expect(winter.rrule).toContain("BYDAY=MO,TU,WE,TH,FR");
  });

  it("excludes no-class days that fall on meeting days", () => {
    const term = {
      ...FALL,
      skipDates: ["2026-10-12", "2026-10-13", "2026-11-25", "2026-11-26"],
    };
    const [tr] = scheduleEvents([course("TR")], 1271, term);
    expect(tr.exdate).toBe(
      "EXDATE;TZID=America/New_York:20261013T090000,20261126T090000"
    );
    const [f] = scheduleEvents([course("F")], 1271, term);
    expect(f.exdate).toBeUndefined();
  });

  it("exports nothing without term dates", () => {
    expect(scheduleEvents([course("TR")], 1271)).toHaveLength(0);
    expect(
      scheduleEvents([course("TR")], 1271, { startDate: "2026-09-10" })
    ).toHaveLength(0);
  });

  it("skips meetings without days or times", () => {
    expect(scheduleEvents([course("TBA")], 1271, FALL)).toHaveLength(0);
    expect(scheduleEvents([course("MW", "", "")], 1271, FALL)).toHaveLength(0);
  });
});
