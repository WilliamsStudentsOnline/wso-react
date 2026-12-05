import {
  DailyMessage,
  DailyMessagesDay,
  EventsDay,
  foldEvents,
} from "./dailyMessagesData";

const msg = (
  id: number,
  start: string | null,
  category?: string
): DailyMessage => ({
  id,
  type: start ? "event" : "announcement",
  title: `m${id}`,
  summary: "",
  body: "",
  bodyHtml: "",
  url: "",
  moreUrl: "",
  ticketUrl: "",
  imageUrl: "",
  audiences: ["students"],
  runDates: [],
  author: { name: "", email: "", department: "" },
  departments: [],
  organizations: "",
  category,
  event: start
    ? {
        start,
        end: start,
        allDay: false,
        timeFormatted: "",
        venue: "",
        room: "",
      }
    : null,
});

const ids = (day: DailyMessagesDay | null) =>
  day?.categories.map((c) => [c.name, c.messages.map((m) => m.id)]);

describe("foldEvents", () => {
  const day: DailyMessagesDay = {
    date: "2026-12-02",
    updateTime: "dm",
    categories: [
      {
        name: "Arts at Williams",
        messages: [msg(1, "2026-12-02T19:00:00-05:00")],
      },
      { name: "General Announcements", messages: [msg(2, null)] },
    ],
  };
  const events: EventsDay = {
    date: "2026-12-02",
    updateTime: "ev",
    events: [
      msg(1, "2026-12-02T19:00:00-05:00", "Arts at Williams"),
      msg(5, "2026-12-02T18:00:00-05:00"),
      msg(4, "2026-12-02T20:00:00-05:00", "Arts at Williams"),
      msg(3, "2026-12-02T12:00:00-05:00", "Arts at Williams"),
      msg(6, "2026-12-02T09:00:00-05:00", "Language Tables"),
    ],
  };

  it("drops duplicates and folds events into matching groups by start", () => {
    expect(ids(foldEvents(day, events))).toEqual([
      ["Arts at Williams", [1, 3, 4]],
      ["General Announcements", [2]],
      ["Language Tables", [6]],
      ["Other events", [5]],
    ]);
  });

  it("builds a day from events alone", () => {
    const folded = foldEvents(null, events);
    expect(folded?.updateTime).toBe("ev");
    expect(folded?.categories.at(-1)?.name).toBe("Other events");
  });

  it("leaves the day alone without events", () => {
    expect(foldEvents(day, null)).toBe(day);
    expect(foldEvents(null, null)).toBeNull();
  });
});
