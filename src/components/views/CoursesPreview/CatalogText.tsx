import React, { ReactNode } from "react";

type Mark = "em" | "strong";
const MARKS: Record<string, Mark> = {
  i: "em",
  em: "em",
  b: "strong",
  strong: "strong",
};

const TAG = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)[^>]*>/g;

type Frame = { mark?: Mark; children: ReactNode[] };

const renderInline = (text: string, keyPrefix: string): ReactNode[] => {
  const root: Frame = { children: [] };
  const stack: Frame[] = [root];
  let key = 0;
  const top = () => stack[stack.length - 1];
  const pushText = (s: string) => {
    if (s) top().children.push(s);
  };
  const close = () => {
    const frame = stack.pop() as Frame;
    const Tag = frame.mark as Mark;
    key += 1;
    top().children.push(
      <Tag key={`${keyPrefix}-${key}`}>{frame.children}</Tag>
    );
  };

  let last = 0;
  TAG.lastIndex = 0;
  let m = TAG.exec(text);
  while (m) {
    pushText(text.slice(last, m.index));
    last = m.index + m[0].length;
    const closing = m[1] === "/";
    const name = m[2].toLowerCase();
    const mark = MARKS[name];
    if (name === "br") {
      key += 1;
      top().children.push(<br key={`${keyPrefix}-${key}`} />);
    } else if (mark && !closing) {
      stack.push({ mark, children: [] });
    } else if (mark && closing) {
      const depth = stack.map((f) => f.mark).lastIndexOf(mark);
      if (depth > 0) while (stack.length > depth) close();
    }
    m = TAG.exec(text);
  }
  pushText(text.slice(last));
  while (stack.length > 1) close();
  return root.children;
};

const paragraphs = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .split(/\s*\n\s*/)
    .map((p) => p.replace(/[ \t\f\v\u00a0]+/g, " ").trim())
    .filter((p) => p.replace(TAG, "").trim() || /<\s*br/i.test(p));

export const catalogPlainText = (text?: string) =>
  paragraphs(text || "")
    .map((p) => p.replace(TAG, (tag) => (/^<\s*br/i.test(tag) ? " " : "")))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

const CatalogText = ({ text }: { text?: string }) => {
  const paras = paragraphs(text || "");
  if (paras.length === 0) return null;
  return (
    <>
      {paras.map((p, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <React.Fragment key={i}>
          {i > 0 && " "}
          <span className="cp-para">{renderInline(p, `p${i}`)}</span>
        </React.Fragment>
      ))}
    </>
  );
};

export default CatalogText;
