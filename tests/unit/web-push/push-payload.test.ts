import { it, expect } from "vitest";

import { parsePushPayload } from "#app/features/pwa/push-payload";

const parse = (data: object) =>
  parsePushPayload(
    JSON.stringify({ v: 1, title: "Title", body: "Message", tag: "id", ...data }),
    "https://example.org",
  );

it.each(["/objave/otvori/post", "/?obavijest=abc", "/?datum=date-1&dan=2027-01-01#vazan-datum"])(
  "opens %s",
  (url) => {
    expect(parse({ url })?.url).toBe(url);
  },
);

it.each([
  "//example.org",
  "https://other.org",
  "/admin",
  "/objave/../admin",
  "/",
  "/?obavijest=abc&x=1",
  "/?datum=date-1",
])("refuses to open %s", (url) => {
  expect(parse({ url })).toBeNull();
});

it.each([
  ["an unknown version", { v: 2 }],
  ["a long text", { body: "a".repeat(241) }],
  ["an oversized message", { padding: "č".repeat(2048) }],
])("rejects %s", (_, change) => {
  expect(parse({ url: "/objave/otvori/post", ...change })).toBeNull();
});
