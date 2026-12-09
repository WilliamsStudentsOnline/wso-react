// Ask Ephelia API client; set VITE_EPHELIA_API_URL to use a non-local server
export const EPHELIA_API_URL: string =
  import.meta.env.VITE_EPHELIA_API_URL || "http://127.0.0.1:8765";

export type EpheliaSource = {
  n: number;
  title: string;
  url: string;
  site: string;
  category: string;
  doc_type: string;
  heading: string;
  retrieved_at: string;
  published: string | null;
  snippet: string;
};

export type EpheliaMode = "generated" | "excerpts" | "no_results";

export type EpheliaTurn = {
  role: "user" | "assistant";
  content: string;
};

export type EpheliaHandlers = {
  onSources: (info: {
    query: string;
    mode: EpheliaMode;
    reason: string | null;
    sources: EpheliaSource[];
  }) => void;
  onToken: (text: string) => void;
  onDone: (info: {
    answer: string;
    citations: number[];
    followups: string[];
  }) => void;
};

export type SSEEvent = { event: string; data: string };

// Splits a text/event-stream buffer into complete events and the unfinished remainder
export const parseSSE = (
  buffer: string
): { events: SSEEvent[]; rest: string } => {
  const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = blocks.pop() ?? "";
  const events = blocks
    .map((block) => {
      let event = "message";
      const data: string[] = [];
      block.split("\n").forEach((line) => {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
      });
      return { event, data: data.join("\n") };
    })
    .filter((e) => e.data !== "");
  return { events, rest };
};

// Turns [1], [1][2] and [1, 2] into markdown links the answer renderer shows as source chips
export const linkCitations = (text: string, sourceCount: number): string =>
  text.replace(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g, (match, nums) => {
    const valid = String(nums)
      .split(",")
      .map((x) => Number(x.trim()))
      .filter((n) => n >= 1 && n <= sourceCount);
    return valid.length
      ? valid.map((n) => `[${n}](#cite-${n})`).join("")
      : match;
  });

export const citedNumbers = (text: string): number[] => {
  const found = new Set<number>();
  for (const m of text.matchAll(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g)) {
    m[1].split(",").forEach((x) => found.add(Number(x.trim())));
  }
  return [...found].sort((a, b) => a - b);
};

export const askEphelia = async (
  messages: EpheliaTurn[],
  handlers: EpheliaHandlers,
  signal: AbortSignal
): Promise<void> => {
  const response = await fetch(`${EPHELIA_API_URL}/api/v1/ephelia/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, stream: true }),
    signal,
  });
  if (!response.ok || !response.body) {
    throw new Error(`Ask Ephelia server returned ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSSE(buffer);
    buffer = parsed.rest;
    parsed.events.forEach(({ event, data }) => {
      const payload = JSON.parse(data);
      if (event === "sources") handlers.onSources(payload);
      else if (event === "token") handlers.onToken(payload);
      else if (event === "done") handlers.onDone(payload);
    });
  }
};
