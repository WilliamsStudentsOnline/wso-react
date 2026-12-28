import { groupCrossListed } from "./courseUtils";

const meeting = { days: "MR", start: "13:10", end: "15:50" };

describe("groupCrossListed", () => {
  it("merges listings of the same class but keeps distinct sections apart", () => {
    const groups = groupCrossListed([
      {
        classNbr: 1,
        code: "AFR 201",
        component: "STU",
        section: "01",
        meetings: [meeting],
      },
      {
        classNbr: 2,
        code: "DANC 201",
        component: "STU",
        section: "01",
        meetings: [meeting],
      },
      {
        classNbr: 3,
        code: "AFR 201",
        component: "STU",
        section: "02",
        meetings: [meeting],
      },
    ]);
    expect(groups.map((g) => g.map((s) => s.classNbr))).toEqual([[1, 2], [3]]);
  });
});
