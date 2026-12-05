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

  it("removes empty paragraphs and stray breaks", () => {
    expect(sanitizeHtml("one\n\n&nbsp;\n\n<br>two<br>\n\n<br>")).toBe(
      "<p>one</p><p>two</p>"
    );
  });
});
