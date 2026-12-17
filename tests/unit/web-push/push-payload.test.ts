import { it, expect } from "vitest";

import { parsePushPayload } from "#app/features/pwa/push-payload";

const origin = "https://example.org";
const parse = (data: object) =>
  parsePushPayload(JSON.stringify({ title: "Title", body: "Message", tag: "id", ...data }), origin);

it("opens posts through the existing resolver and builds other destinations from IDs", () => {
  expect(parse({ v: 1, url: "/objave/otvori/post" })?.url).toBe("/objave/otvori/post");
  expect(parse({ v: 2, kind: "dates", id: "date-1", day: "2027-01-01" })?.url).toBe(
    "/?datum=date-1&dan=2027-01-01",
  );
  expect(parse({ v: 2, kind: "announcements", id: "abc" })?.url).toBe("/?obavijest=abc");
});
it("rejects malformed, oversized and cross-origin push data", () => {
  for (const url of [
    "//example.org",
    "https://other.org",
    "/admin",
    "/objave/../admin",
    "/?obavijest=abc",
  ]) {
    expect(parse({ v: 1, url })).toBeNull();
  }

  const banner = { v: 2, kind: "announcements", id: "abc" };

  for (const extra of [
    { id: "abc&x=1" },
    { kind: "dates" },
    { url: "https://other.org" },
    { body: "a".repeat(241) },
    { padding: "č".repeat(2048) },
  ]) {
    expect(parse({ ...banner, ...extra })).toBeNull();
  }
});
