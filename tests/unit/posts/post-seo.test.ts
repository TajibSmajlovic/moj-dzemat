import { describe, expect, it } from "vitest";

import {
  buildPostPageMeta,
  postDescription,
  type PostMetadata,
} from "#app/features/posts/post-seo";

const event = {
  id: "event-1",
  day: "2027-01-02",
  time: { kind: "unstated" as const },
  location: null,
};

const post: PostMetadata = {
  title: "Izlet",
  slug: "izlet",
  type: "dogadjaj",
  publishedAt: "2026-12-30T23:30:00Z",
  body: "<p>Pozivamo vas...</p>",
  images: [],
  events: [],
};

function description(location: string | null) {
  const meta = buildPostPageMeta({
    post: {
      ...post,
      events: [{ ...event, location }],
    },
    siteUrl: "https://dzemat.test",
  });

  return meta.find((tag) => "name" in tag && tag.name === "description");
}

describe("the description of a shared event", () => {
  it("puts one full stop between the date and the text", () => {
    expect(description(null)).toMatchObject({
      content: "Subota, 2. januar 2027. Pozivamo vas...",
    });
    expect(description("Mekteb")).toMatchObject({
      content: "Subota, 2. januar 2027. · Mekteb. Pozivamo vas...",
    });
  });
});

describe("post previews", () => {
  const obituary: PostMetadata = {
    ...post,
    type: "smrtovnica",
    title: "Rahmetli A. B.",
    body: "<p>Mi smo svi Allahovi i mi ćemo se Njemu vratiti.</p>",
  };

  it("distinguishes obituaries with the same opening and labels the local publication date", () => {
    expect(postDescription(obituary)).toBe(
      "Smrtovnica – Rahmetli A. B. · Objavljeno 31. decembar 2026.",
    );
    expect(postDescription({ ...obituary, title: "Smrtovnica – rahmetli C. D." })).toBe(
      "Smrtovnica – rahmetli C. D. · Objavljeno 31. decembar 2026.",
    );
  });

  it("shows the confirmed funeral details when available", () => {
    expect(postDescription({ ...obituary, events: [{ ...event, location: "Mezarje" }] })).toBe(
      "Smrtovnica – Rahmetli A. B. · Dženaza – subota, 2. januar 2027. · Mezarje",
    );
  });

  it("gives image-only announcements a readable preview", () => {
    expect(postDescription({ ...post, type: "obavijest", body: "<p>&nbsp;</p>" })).toBe(
      "Izlet · Objavljeno 31. decembar 2026.",
    );
  });

  it("keeps a short poster caption with the title and publication date", () => {
    expect(postDescription({ ...post, type: "obavijest", body: "<p>Prijave do petka.</p>" })).toBe(
      "Izlet · Prijave do petka. · Objavljeno 31. decembar 2026.",
    );
  });
});
