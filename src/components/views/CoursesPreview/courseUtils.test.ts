import { EMPTY_FILTERS, matchesFilters, searchScore } from "./courseUtils";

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
