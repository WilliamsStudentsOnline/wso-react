import { sanitizeHtml } from "./sanitizeHtml";

describe("sanitizeHtml", () => {
  it("splits blank-line paragraphs and keeps safe formatting", () => {
    expect(
      sanitizeHtml(
        '<a href="https://forms.gle/x"><b>Register</b></a>\r\n\r\n<span style="font-weight: 400">Line one\nline two</span>'
      )
    ).toBe(
      '<p><a href="https://forms.gle/x" target="_blank" rel="noopener noreferrer"><b>Register</b></a></p><p>Line one<br>line two</p>'
    );
  });

  it("drops scripts, handlers and unsafe links", () => {
    expect(
      sanitizeHtml(
        '<p onclick="x()">hi<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">bad</a></p>'
      )
    ).toBe("<p>hibad</p>");
  });

  it("leaves tagged markup without adding breaks", () => {
    expect(
      sanitizeHtml(
        '<p>Intro</p>\n<ul>\n<li><p>One</p></li>\n<li>Two\n<ul>\n<li>Nested</li>\n</ul>\n</li>\n</ul>\n<p>End <a href="https://x.org" class="external-link">here</a>.</p>'
      ).replace(/\n/g, "")
    ).toBe(
      '<p>Intro</p><ul><li>One</li><li>Two<ul><li>Nested</li></ul></li></ul><p>End <a href="https://x.org/" target="_blank" rel="noopener noreferrer">here</a>.</p>'
    );
  });

  it("removes empty paragraphs and stray breaks", () => {
    expect(sanitizeHtml("one\n\n&nbsp;\n\n<br>two<br>\n\n<br>")).toBe(
      "<p>one</p><p>two</p>"
    );
  });
});
