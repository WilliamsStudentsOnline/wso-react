import {
  citedNumbers,
  linkCitations,
  parseSSE,
} from "../components/views/AskEphelia/ephelia";

test("parseSSE returns complete events and keeps the unfinished tail", () => {
  const { events, rest } = parseSSE(
    'event: sources\ndata: {"mode":"generated"}\n\nevent: token\ndata: "Hel'
  );
  expect(events).toEqual([{ event: "sources", data: '{"mode":"generated"}' }]);
  expect(rest).toBe('event: token\ndata: "Hel');

  const next = parseSSE(`${rest}lo"\r\n\r\n`);
  expect(next.events).toEqual([{ event: "token", data: '"Hello"' }]);
  expect(next.rest).toBe("");
});

test("linkCitations links valid source numbers only", () => {
  expect(linkCitations("Yes [1][2]. See [1, 3] and [9].", 3)).toBe(
    "Yes [1](#cite-1)[2](#cite-2). See [1](#cite-1)[3](#cite-3) and [9]."
  );
  expect(linkCitations("A [link](https://williams.edu)", 3)).toBe(
    "A [link](https://williams.edu)"
  );
});

test("citedNumbers collects every cited source once", () => {
  expect(citedNumbers("A [2] b [1][2] c [3, 1]")).toEqual([1, 2, 3]);
});
