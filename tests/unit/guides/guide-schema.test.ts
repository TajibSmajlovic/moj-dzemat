import { parseWithZod } from "@conform-to/zod/v4";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GUIDE_TOPICS } from "#app/features/guides/admin/guide-topics";
import { guideSchema, type GuideInput } from "#app/features/guides/guide-schema";

const COMPLETE: GuideInput = {
  title: "Kako platiti članarinu",
  summary: "Koliko iznosi i kome se plaća.",
  body: "<p>Javite se odboru.</p>",
  reviewedOn: "2026-12-20",
};

function errorsOf(input: GuideInput, { complete }: { complete: boolean }) {
  const result = guideSchema({ complete }).safeParse(input);

  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map(({ path, message }) => [path.join("."), message]));
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-22T12:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("guideSchema", () => {
  it("lets a draft wait for everything but its title", () => {
    expect(errorsOf({ title: "Akika" }, { complete: false })).toEqual({});
    expect(errorsOf({ title: "" }, { complete: false })).toHaveProperty("title");
  });

  it("publishes a guide that someone has checked", () => {
    expect(errorsOf(COMPLETE, { complete: true })).toEqual({});
  });

  it("names everything a guide lacks before it can be public", () => {
    expect(errorsOf({ title: "Akika", body: "<p></p>" }, { complete: true })).toEqual({
      summary: "Kratak opis je obavezan za objavljivanje.",
      body: "Tekst upute je obavezan za objavljivanje.",
      reviewedOn: "Unesite dan kad je neko odgovoran potvrdio da je sve tačno.",
    });
  });

  it("finds an empty place in every field, also when formatting splits its mark", () => {
    const message = "Dopunite ili obrišite mjesta označena sa [Dopuniti: …] prije objave.";
    const unfinished: GuideInput = {
      ...COMPLETE,
      title: "Kako platiti [Dopuniti: šta]",
      summary: "Iznosi [dopuniti: iznos].",
      body: "<p>Platite [<strong>&nbsp;Dopuniti</strong>: kome].</p>",
    };

    expect(errorsOf(unfinished, { complete: false })).toEqual({});
    expect(errorsOf(unfinished, { complete: true })).toEqual({
      title: message,
      summary: message,
      body: message,
    });
  });

  it("names everything that is missing at once, also beside a missing title", () => {
    const form = new FormData();

    form.set("title", "");

    const submission = parseWithZod(form, { schema: guideSchema({ complete: true }) });

    expect(submission.reply().error).toEqual({
      title: ["Naslov je obavezan."],
      summary: ["Kratak opis je obavezan za objavljivanje."],
      body: ["Tekst upute je obavezan za objavljivanje."],
      reviewedOn: ["Unesite dan kad je neko odgovoran potvrdio da je sve tačno."],
    });
  });

  it("rejects a check that has not happened yet", () => {
    expect(errorsOf({ ...COMPLETE, reviewedOn: "2026-12-23" }, { complete: false })).toEqual({
      reviewedOn: "Dan provjere ne može biti u budućnosti.",
    });
  });

  it.each(Object.entries(GUIDE_TOPICS))(
    "saves the prepared text %s as a draft, but never publishes it with its blanks",
    (_id, { text }) => {
      const checked = { ...text, reviewedOn: "2026-12-20" };

      expect(errorsOf(checked, { complete: false })).toEqual({});
      expect(errorsOf(checked, { complete: true })).toEqual({
        body: "Dopunite ili obrišite mjesta označena sa [Dopuniti: …] prije objave.",
      });
    },
  );
});
