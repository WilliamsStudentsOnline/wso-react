import {
  EMPTY_FILTERS,
  groupCrossListed,
  matchesFilters,
  searchScore,
} from "./courseUtils";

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

describe("semester search", () => {
  const ml = {
    title: "Machine Learning",
    listings: [{ code: "CSCI 374", subject: "CSCI" }],
  };
  const stats = {
    title: "Statistical Learning",
    listings: [{ code: "STAT 442", subject: "STAT" }],
    description: "Overlaps with machine learning.",
  };
  const names = { CSCI: "Computer Science" };
  const q = (text: string) => ({ ...EMPTY_FILTERS, q: text });

  it("ranks title matches above description matches", () => {
    expect(searchScore(ml, "machine learning")).toBeGreaterThan(
      searchScore(stats, "machine learning")
    );
  });

  it("matches codes without the space and department names", () => {
    expect(matchesFilters(ml, q("csci374"))).toBe(true);
    expect(matchesFilters(ml, q("computer science"), undefined, names)).toBe(
      true
    );
    expect(matchesFilters(stats, q("computer science"), undefined, names)).toBe(
      false
    );
  });
});
