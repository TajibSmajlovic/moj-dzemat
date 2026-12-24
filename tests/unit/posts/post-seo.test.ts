import { describe, expect, it } from "vitest";

import { buildPostPageMeta } from "#app/features/posts/post-seo";

const event = {
  id: "event-1",
  day: "2027-01-02",
  time: { kind: "unstated" as const },
  location: null as string | null,
};

function description(location: string | null) {
  const meta = buildPostPageMeta({
    post: {
      title: "Izlet",
      slug: "izlet",
      body: "<p>Pozivamo vas...</p>",
      images: [],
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
