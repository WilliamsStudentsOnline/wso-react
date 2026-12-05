const KEEP = new Set([
  "P",
  "BR",
  "B",
  "STRONG",
  "I",
  "EM",
  "U",
  "A",
  "UL",
  "OL",
  "LI",
  "BLOCKQUOTE",
]);
const DROP = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "FORM",
  "INPUT",
  "BUTTON",
  "TEXTAREA",
  "SELECT",
  "IMG",
  "SVG",
  "VIDEO",
  "AUDIO",
  "LINK",
  "META",
]);

const safeHref = (href: string | null) => {
  if (!href) return null;
  try {
    const url = new URL(href, "https://events.williams.edu/");
    return ["http:", "https:", "mailto:"].includes(url.protocol)
      ? url.href
      : null;
  } catch {
    return null;
  }
};

const clean = (node: Node, doc: Document) => {
  Array.from(node.childNodes).forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) return;
    if (child.nodeType !== Node.ELEMENT_NODE) {
      child.remove();
      return;
    }
    const el = child as Element;
    if (DROP.has(el.tagName)) {
      el.remove();
      return;
    }
    clean(el, doc);
    if (!KEEP.has(el.tagName)) {
      el.replaceWith(...Array.from(el.childNodes));
      return;
    }
    const href = el.tagName === "A" ? safeHref(el.getAttribute("href")) : null;
    Array.from(el.attributes).forEach((a) => el.removeAttribute(a.name));
    if (el.tagName === "A") {
      if (!href) {
        el.replaceWith(...Array.from(el.childNodes));
        return;
      }
      el.setAttribute("href", href);
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
    }
  });
};

const BLOCK = /<\/?(p|ul|ol|li|div|blockquote|h[1-6])\b/i;

// raw post_content may lack <p> tags
export const sanitizeHtml = (html: string): string => {
  const wrapped = html
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .map((chunk) =>
      BLOCK.test(chunk) ? chunk : `<p>${chunk.replace(/\r?\n/g, "<br>")}</p>`
    )
    .join("");
  const doc = new DOMParser().parseFromString(wrapped, "text/html");
  clean(doc.body, doc);
  doc.body.querySelectorAll("body > br").forEach((br) => br.remove());
  doc.body
    .querySelectorAll("li > p")
    .forEach((p) => p.replaceWith(...Array.from(p.childNodes)));
  doc.body.querySelectorAll("p").forEach((p) => {
    while (p.firstChild?.nodeName === "BR") p.firstChild.remove();
    while (p.lastChild?.nodeName === "BR") p.lastChild.remove();
    if (!p.textContent?.trim()) p.remove();
  });
  return doc.body.innerHTML;
};
