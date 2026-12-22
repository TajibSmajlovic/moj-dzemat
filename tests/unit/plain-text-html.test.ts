import { describe, expect, it } from "vitest";

import { isBlankHtml, splitOpening } from "#app/lib/plain-text-html";

describe("isBlankHtml", () => {
  it.each(["", "  ", "<p></p>", "<p><br></p>", "<p>&nbsp;</p>\n<ul><li> </li></ul>"])(
    "has nothing to read in %j",
    (html) => {
      expect(isBlankHtml(html)).toBe(true);
    },
  );

  it.each([
    "tekst",
    "<p>tekst</p>",
    "<p></p><ul><li><strong>a</strong></li></ul>",
    "<p>1 &lt; 2</p>",
  ])("finds the text in %j", (html) => {
    expect(isBlankHtml(html)).toBe(false);
  });
});

describe("splitOpening", () => {
  const long = `<p>${"Sala, kuhinja i učionica. ".repeat(10)}</p>`;

  it("opens long text with its first paragraph and the heading above it", () => {
    expect(
      splitOpening(`<p>Gradimo <strong>divanhanu</strong>.</p><h2>Troškovi</h2>${long}`),
    ).toEqual({
      opening: "<p>Gradimo <strong>divanhanu</strong>.</p>",
      rest: `<h2>Troškovi</h2>${long}`,
    });
    expect(splitOpening(`<h2>Uvod</h2><p style="text-align: center">Gradimo.</p>${long}`)).toEqual({
      opening: '<h2>Uvod</h2><p style="text-align: center">Gradimo.</p>',
      rest: long,
    });
  });

  it("never opens with a line the editor left blank", () => {
    expect(splitOpening(`<p></p><p>Gradimo.</p><p><br /></p>${long}`)).toEqual({
      opening: "<p>Gradimo.</p>",
      rest: long,
    });
    expect(splitOpening(`<h2>Uvod</h2><p> </p><p>Gradimo.</p>${long}`)).toEqual({
      opening: "<h2>Uvod</h2><p>Gradimo.</p>",
      rest: long,
    });
  });

  it.each([
    ["short text", "<p>Gradimo.</p><p>Hvala svima.</p>"],
    ["one long paragraph", long],
    ["text that opens with a list", `<ul><li><p>sala</p></li></ul>${long}`],
    ["text that opens with preformatted lines", `<pre>sala</pre>${long}`],
  ])("keeps %s whole", (_, html) => {
    expect(splitOpening(html)).toEqual({ opening: html, rest: null });
  });
});
