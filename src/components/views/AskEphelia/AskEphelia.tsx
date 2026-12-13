import React, {
  FormEvent,
  KeyboardEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import Markdown from "markdown-to-jsx/react";

import "../../stylesheets/AskEphelia.css";
import ServiceHeader from "../../ui/ServiceHeader";
import ContentPane from "../../ui/ContentPane";
import Button from "../../ui/Button";
import { Line } from "../../ui/Skeleton";
import {
  EpheliaMode,
  EpheliaSource,
  EpheliaTurn,
  askEphelia,
  citedNumbers,
  linkCitations,
} from "./ephelia";

type Status = "searching" | "writing" | "done" | "error";

type Exchange = {
  id: number;
  question: string;
  answer: string;
  sources: EpheliaSource[];
  followups: string[];
  mode: EpheliaMode | null;
  reason: string | null;
  status: Status;
};

const STORAGE_KEY = "ask-ephelia-chat";
const HISTORY_EXCHANGES = 4;

const EXAMPLES = [
  "How do I declare a major?",
  "Can I take a class pass/fail?",
  "How does housing selection work?",
  "What are the prerequisites for CSCI 134?",
  "How do I find a student job on campus?",
  "How do I see a counselor?",
];

const loadSaved = (): Exchange[] => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

const savedOn = (date: string) => {
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? ""
    : parsed.toLocaleDateString("en-US", { month: "short", year: "numeric" });
};

// Page titles often end with " – Office Name"; the site is shown separately
const shortTitle = (title: string) => title.split(/\s[–—|]\s/)[0] || title;

const SourceChip = ({
  href,
  children,
  sources,
}: {
  href?: string;
  children?: ReactNode;
  sources: EpheliaSource[];
}) => {
  const match = /^#cite-(\d+)$/.exec(href || "");
  if (!match) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  const source = sources[Number(match[1]) - 1];
  return (
    <a
      className="ephelia-cite"
      href={source?.url}
      target="_blank"
      rel="noopener noreferrer"
      title={source ? shortTitle(source.title) : undefined}
      aria-label={`Source ${match[1]}${source ? `: ${shortTitle(source.title)}` : ""}`}
    >
      {match[1]}
    </a>
  );
};

const plainHeading = ({ children }: { children?: ReactNode }) => (
  <p className="ephelia-answer__heading">{children}</p>
);

const AnswerText = ({
  text,
  sources,
}: {
  text: string;
  sources: EpheliaSource[];
}) => (
  <div className="ephelia-answer__text">
    <Markdown
      options={{
        forceBlock: true,
        disableParsingRawHTML: true,
        overrides: {
          a: { component: SourceChip, props: { sources } },
          h1: plainHeading,
          h2: plainHeading,
          h3: plainHeading,
          h4: plainHeading,
          h5: plainHeading,
          h6: plainHeading,
        },
      }}
    >
      {linkCitations(text, sources.length)}
    </Markdown>
  </div>
);

const SourceItem = ({
  source,
  showSnippet,
}: {
  source: EpheliaSource;
  showSnippet: boolean;
}) => (
  <li className="ephelia-source">
    <span className="ephelia-source__n">{source.n}</span>
    <div className="ephelia-source__body">
      <a href={source.url} target="_blank" rel="noopener noreferrer">
        {shortTitle(source.title)}
      </a>
      <span className="ephelia-source__meta">
        {source.site}
        {source.retrieved_at ? ` · saved ${savedOn(source.retrieved_at)}` : ""}
      </span>
      {showSnippet && source.snippet && (
        <span className="ephelia-source__snippet">
          {source.snippet.replace(/^[\s.,;:)\]]+/, "")}
        </span>
      )}
    </div>
  </li>
);

const SourceList = ({ exchange }: { exchange: Exchange }) => {
  const { sources } = exchange;
  if (sources.length === 0) return null;
  const cited = new Set(citedNumbers(exchange.answer));
  const excerpts = exchange.mode !== "generated";
  const main = excerpts ? sources : sources.filter((s) => cited.has(s.n));
  const more = excerpts ? [] : sources.filter((s) => !cited.has(s.n));

  return (
    <div className="ephelia-sources">
      <h3 className="ephelia-label">
        {excerpts ? "Relevant pages" : "Sources"}
      </h3>
      {main.length > 0 && (
        <ol className="ephelia-source-list">
          {main.map((s) => (
            <SourceItem key={s.n} source={s} showSnippet={excerpts} />
          ))}
        </ol>
      )}
      {more.length > 0 && (
        <details className="ephelia-more">
          <summary>
            {main.length > 0
              ? `${more.length} more pages searched`
              : `${more.length} pages searched`}
          </summary>
          <ol className="ephelia-source-list">
            {more.map((s) => (
              <SourceItem key={s.n} source={s} showSnippet={false} />
            ))}
          </ol>
        </details>
      )}
    </div>
  );
};

const ExchangeView = ({
  exchange,
  busy,
  onAsk,
}: {
  exchange: Exchange;
  busy: boolean;
  onAsk: (question: string) => void;
}) => {
  const waiting =
    exchange.status === "searching" ||
    (exchange.status === "writing" && exchange.answer === "");

  return (
    <div className="ephelia-exchange">
      <p className="ephelia-question">{exchange.question}</p>
      <div className="ephelia-answer">
        {waiting && (
          <div className="ephelia-answer__waiting">
            <p className="ephelia-status" role="status">
              {exchange.status === "searching"
                ? "Searching Williams pages…"
                : "Writing an answer…"}
            </p>
            <Line width="92%" />
            <Line width="80%" />
            <Line width="64%" />
          </div>
        )}
        {exchange.status === "error" && (
          <div className="ephelia-error" role="alert">
            <p>
              Couldn&apos;t reach Ask Ephelia. Make sure its server is running,
              then try again.
            </p>
            <Button
              variant="toggle"
              onClick={() => onAsk(exchange.question)}
              disabled={busy}
            >
              Try again
            </Button>
          </div>
        )}
        {!waiting && exchange.answer && (
          <AnswerText text={exchange.answer} sources={exchange.sources} />
        )}
        {exchange.status === "done" && <SourceList exchange={exchange} />}
        {exchange.status === "done" && exchange.followups.length > 0 && (
          <div className="ephelia-followups">
            <h3 className="ephelia-label">Ask next</h3>
            <ul>
              {exchange.followups.map((f) => (
                <li key={f}>
                  <button
                    type="button"
                    className="ephelia-chip"
                    onClick={() => onAsk(f)}
                    disabled={busy}
                  >
                    {f}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

const AskEphelia = () => {
  const [exchanges, setExchanges] = useState<Exchange[]>(loadSaved);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const followBottom = useRef(true);

  useEffect(() => {
    const done = exchanges.filter((e) => e.status === "done");
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(done));
  }, [exchanges]);

  // Keep the newest text in view while it streams, unless the reader scrolled up
  useEffect(() => {
    const scroller = endRef.current?.closest(".layout-scroll");
    if (!scroller) return undefined;
    // Measured to the end of the conversation, not the page: WSO's footer sits below it
    const onScroll = () => {
      const end = endRef.current;
      if (!end) return;
      followBottom.current =
        end.getBoundingClientRect().top -
          scroller.getBoundingClientRect().bottom <
        160;
    };
    scroller.addEventListener("scroll", onScroll);
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (followBottom.current && exchanges.length > 0) {
      endRef.current?.scrollIntoView({ block: "end" });
    }
  }, [exchanges]);

  useEffect(() => () => controller.current?.abort(), []);

  const update = (id: number, change: (e: Exchange) => Partial<Exchange>) =>
    setExchanges((all) =>
      all.map((e) => (e.id === id ? { ...e, ...change(e) } : e))
    );

  const resizeInput = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;

    const history: EpheliaTurn[] = exchanges
      .filter((e) => e.status === "done" && e.answer)
      .slice(-HISTORY_EXCHANGES)
      .flatMap((e) => [
        { role: "user" as const, content: e.question },
        { role: "assistant" as const, content: e.answer },
      ]);
    const id = Date.now();
    setExchanges((all) => [
      ...all.filter((e) => e.status === "done"),
      {
        id,
        question,
        answer: "",
        sources: [],
        followups: [],
        mode: null,
        reason: null,
        status: "searching",
      },
    ]);
    setInput("");
    requestAnimationFrame(resizeInput);
    followBottom.current = true;
    setBusy(true);
    controller.current = new AbortController();

    try {
      await askEphelia(
        [...history, { role: "user", content: question }],
        {
          onSources: ({ mode, reason, sources }) =>
            update(id, () => ({ mode, reason, sources, status: "writing" })),
          onToken: (text) =>
            update(id, (e) => ({ answer: e.answer + text, status: "writing" })),
          onDone: ({ answer, followups }) =>
            update(id, () => ({ answer, followups, status: "done" })),
        },
        controller.current.signal
      );
      update(id, (e) => (e.status === "done" ? {} : { status: "done" }));
    } catch (error) {
      if ((error as Error).name === "AbortError") {
        update(id, (e) => ({
          status: "done",
          answer: e.answer ? `${e.answer} …` : "(Stopped.)",
        }));
      } else {
        update(id, () => ({ status: "error" }));
      }
    } finally {
      setBusy(false);
      controller.current = null;
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    ask(input);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      ask(input);
    }
  };

  const newChat = () => {
    controller.current?.abort();
    setExchanges([]);
    setInput("");
    inputRef.current?.focus();
  };

  return (
    <div className="ask-ephelia">
      <ServiceHeader
        title="Ask Ephelia"
        tabs={
          exchanges.length > 0
            ? [
                {
                  type: "button",
                  id: "new",
                  label: "New chat",
                  onClick: newChat,
                },
              ]
            : []
        }
        notice={
          <p className="ephelia-notice">
            Answers from saved Williams web pages, with sources. Beta.
          </p>
        }
      />
      <ContentPane>
        <section className="ephelia-main">
          {exchanges.length === 0 ? (
            <div className="ephelia-welcome">
              <p className="ephelia-welcome__lead">
                Ask about classes, deadlines, housing, offices, and life at
                Williams.
              </p>
              <p className="ephelia-welcome__note">
                Every answer links to the williams.edu pages it came from. It
                can still be wrong, so check dates and deadlines on the linked
                page.
              </p>
              <h2 className="ephelia-label">Try asking</h2>
              <ul className="ephelia-examples">
                {EXAMPLES.map((q) => (
                  <li key={q}>
                    <button
                      type="button"
                      className="ephelia-chip"
                      onClick={() => ask(q)}
                    >
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="ephelia-thread" aria-live="polite" aria-busy={busy}>
              {exchanges.map((e) => (
                <ExchangeView key={e.id} exchange={e} busy={busy} onAsk={ask} />
              ))}
            </div>
          )}
          <div className="ephelia-end" ref={endRef} />

          <form className="ephelia-composer" onSubmit={onSubmit}>
            <label htmlFor="ephelia-input" className="ephelia-visually-hidden">
              Your question
            </label>
            <textarea
              id="ephelia-input"
              ref={inputRef}
              rows={1}
              maxLength={2000}
              value={input}
              placeholder="Ask about Williams…"
              onChange={(event) => {
                setInput(event.target.value);
                resizeInput();
              }}
              onKeyDown={onKeyDown}
            />
            {busy ? (
              <Button
                variant="toggle"
                className="ephelia-composer__button"
                onClick={() => controller.current?.abort()}
              >
                Stop
              </Button>
            ) : (
              <Button
                variant="submit"
                type="submit"
                className="ephelia-composer__button"
                disabled={!input.trim()}
              >
                Ask
              </Button>
            )}
          </form>
          <p className="ephelia-disclaimer">
            Ask Ephelia can make mistakes. Confirm important details on the
            linked pages.
          </p>
        </section>
      </ContentPane>
    </div>
  );
};

export default AskEphelia;
