import { describe, expect, it } from "vitest";

import { lastNewsOn, publicFunding } from "#app/features/projects/project-progress";
import { matchesFilter, sortProjects } from "#app/features/projects/project-status";

const day = (value: string) => new Date(`${value}T00:00:00Z`);

const project = (name: string, status: "active" | "preparing" | "completed", news: string) => ({
  name,
  status,
  lastNewsOn: day(news),
  createdAt: day("2026-01-01"),
});

describe("publicFunding", () => {
  const entry = { raised: 500_000, asOf: day("2027-02-01"), goal: null };

  it("keeps the total after collecting ends and hides it when no money is needed", () => {
    expect(publicFunding("ended", entry)).toEqual(entry);
    expect(publicFunding("none", entry)).toBeNull();
  });

  it("shows nothing for a goal without a confirmed total", () => {
    expect(publicFunding("active", { raised: null, asOf: null, goal: 1_000_000 })).toBeNull();
  });
});

describe("lastNewsOn", () => {
  it("takes the newest post, amount, or finished phase", () => {
    const sources = {
      funding: { raised: 1, asOf: day("2027-02-01"), goal: null },
      phases: [
        { status: "completed", endsOn: day("2027-03-01") },
        { status: "planned", endsOn: day("2027-09-01") },
      ],
      latestPostAt: day("2027-01-01"),
    } as const;

    expect(lastNewsOn({ ...sources, phases: [...sources.phases] })).toEqual(day("2027-03-01"));
    expect(lastNewsOn({ ...sources, phases: [] })).toEqual(day("2027-02-01"));
    expect(lastNewsOn({ funding: null, phases: [], latestPostAt: undefined })).toBeNull();
  });
});

describe("project list", () => {
  it("puts work under way first, then the latest news", () => {
    const projects = [
      project("završen", "completed", "2027-05-01"),
      project("starija novost", "active", "2027-01-01"),
      project("priprema", "preparing", "2027-04-01"),
      project("novija novost", "active", "2027-02-01"),
    ];

    expect(sortProjects(projects).map(({ name }) => name)).toEqual([
      "novija novost",
      "starija novost",
      "priprema",
      "završen",
    ]);
  });

  it("finds a paused project under active ones", () => {
    expect(matchesFilter("paused", "aktivni")).toBe(true);
    expect(matchesFilter("paused", "zavrseni")).toBe(false);
    expect(matchesFilter("completed", "zavrseni")).toBe(true);
  });
});
