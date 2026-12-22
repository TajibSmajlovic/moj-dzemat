import { describe, expect, it } from "vitest";

import {
  currentPhases,
  lastNewsOn,
  phaseText,
  publicFunding,
} from "#app/features/projects/project-progress";
import { sortProjects } from "#app/features/projects/project-status";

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

const phase = (name: string, status: "planned" | "active" | "completed") => ({ name, status });
const names = (phases: ReturnType<typeof phase>[]) => currentPhases(phases).map(({ name }) => name);

describe("currentPhases", () => {
  it("shows every phase under way", () => {
    expect(
      names([
        phase("Dozvole", "completed"),
        phase("Temelji", "active"),
        phase("Voda", "active"),
        phase("Krov", "planned"),
      ]),
    ).toEqual(["Temelji", "Voda"]);
  });

  it("falls back to the next phase, then to the last finished one", () => {
    expect(
      names([phase("Dozvole", "completed"), phase("Temelji", "planned"), phase("Krov", "planned")]),
    ).toEqual(["Temelji"]);
    expect(names([phase("Dozvole", "completed"), phase("Temelji", "completed")])).toEqual([
      "Temelji",
    ]);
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

describe("phaseText", () => {
  it.each([
    ["planned", null, "Planirano"],
    ["planned", day("2027-06-01"), "Planirano do 1. jun 2027."],
    ["active", null, "U toku"],
    ["active", day("2027-02-01"), "U toku, planirano do 1. februar 2027."],
    ["completed", null, "Završeno"],
    ["completed", day("2026-05-12"), "Završeno 12. maj 2026."],
  ] as const)("reads as one line for a %s phase ending %s", (status, endsOn, text) => {
    expect(phaseText({ status, endsOn })).toBe(text);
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
});
