import { describe, expect, it } from "vitest";

import {
  defaultLastDay,
  initialsOf,
  lastDayRefusal,
  mostPeople,
  movedLastDay,
  peopleRefusal,
  shownName,
  signupState,
  type SignupSettings,
} from "#app/features/posts/signups/signup";

const TODAY = "2026-12-24";

function stateOf({
  endsOn = "2026-12-30",
  closedByEditor = false,
  people = 0,
  ...settings
}: Partial<SignupSettings> & {
  endsOn?: string | null;
  closedByEditor?: boolean;
  people?: number;
}) {
  return signupState({
    endsOn,
    settings: { lastDay: "2026-12-29", capacity: null, namesPublic: false, ...settings },
    closedByEditor,
    people,
    today: TODAY,
  });
}

const days = (startsOn: string, endsOn = startsOn) => ({ startsOn, endsOn });

const refusal = (lastDay: string, savedLastDay: string | null = null) =>
  lastDayRefusal({ lastDay, savedLastDay, endsOn: "2026-12-30", today: TODAY });

const shown = (nameDisplay: "hidden" | "initials" | "full", nameApproved = false) =>
  shownName({ name: "Ahmed Hodžić", nameDisplay, nameApproved });

describe("signupState", () => {
  it("is open through the whole last day and closed the next one", () => {
    expect(stateOf({ lastDay: TODAY })).toEqual({ kind: "open", placesLeft: null });
    expect(stateOf({ lastDay: "2026-12-23" })).toEqual({ kind: "closed" });
  });

  it("counts places down to full, also when an editor went over them", () => {
    expect(stateOf({ capacity: 20, people: 17 })).toEqual({ kind: "open", placesLeft: 3 });
    expect(stateOf({ capacity: 20, people: 20 })).toEqual({ kind: "full" });
    expect(stateOf({ capacity: 20, people: 26 })).toEqual({ kind: "full" });
  });

  it("obeys an editor who closed it early", () => {
    expect(stateOf({ closedByEditor: true, capacity: 20, people: 20 })).toEqual({ kind: "closed" });
  });

  it("is finished the day after the event, whatever else was set", () => {
    expect(stateOf({ endsOn: TODAY, lastDay: TODAY })).toMatchObject({ kind: "open" });
    expect(stateOf({ endsOn: "2026-12-23", lastDay: TODAY })).toEqual({ kind: "finished" });
  });

  it("waits while the event has no date", () => {
    expect(stateOf({ endsOn: null })).toEqual({ kind: "closed" });
  });
});

describe("how many people one sign-up can have", () => {
  it("is ten, or the places left when there are fewer", () => {
    expect(mostPeople({ kind: "open", placesLeft: null })).toBe(10);
    expect(mostPeople({ kind: "open", placesLeft: 40 })).toBe(10);
    expect(mostPeople({ kind: "open", placesLeft: 3 })).toBe(3);
    expect(mostPeople({ kind: "full" })).toBe(0);
  });

  it("adds the places a saved sign-up already has", () => {
    expect(mostPeople({ kind: "open", placesLeft: 1 }, 4)).toBe(5);
    expect(mostPeople({ kind: "full" }, 4)).toBe(4);
    expect(mostPeople({ kind: "closed" }, 4)).toBe(4);
  });

  it("never takes away people an editor allowed", () => {
    expect(mostPeople({ kind: "open", placesLeft: null }, 25)).toBe(25);
  });

  it("says why more people cannot come", () => {
    expect(peopleRefusal({ kind: "open", placesLeft: 3 }, 3)).toBeNull();
    expect(peopleRefusal({ kind: "open", placesLeft: 3 }, 4)).toBe(
      "Nema dovoljno slobodnih mjesta. Broj može biti najviše 3. Za više osoba javite se odboru.",
    );
    expect(peopleRefusal({ kind: "open", placesLeft: null }, 11)).toBe(
      "Broj može biti najviše 10. Za više osoba javite se odboru.",
    );
    expect(peopleRefusal({ kind: "closed" }, 3, 2)).toBe(
      "Prijave su zatvorene. Broj može biti najviše 2. Za više osoba javite se odboru.",
    );
    expect(peopleRefusal({ kind: "closed" }, 1, 2)).toBeNull();
    expect(peopleRefusal({ kind: "full" }, 3, 2)).toBe(
      "Nema dovoljno slobodnih mjesta. Broj može biti najviše 2. Za više osoba javite se odboru.",
    );
  });
});

describe("the last day for sign-ups", () => {
  it("is the day before the event, or today when that has passed", () => {
    expect(defaultLastDay(days("2026-12-30"), TODAY)).toBe("2026-12-29");
    expect(defaultLastDay(days("2026-12-25"), TODAY)).toBe(TODAY);
    expect(defaultLastDay(days(TODAY), TODAY)).toBe(TODAY);
    // A course that started four days ago.
    expect(defaultLastDay(days("2026-12-20", "2027-01-10"), TODAY)).toBe(TODAY);
  });

  it("moves with the event and stays as many days before it", () => {
    const move = (from: ReturnType<typeof days> | null, to: ReturnType<typeof days>) =>
      movedLastDay({ lastDay: "2026-12-28", from, to, today: TODAY });

    expect(move(days("2026-12-30"), days("2027-01-09"))).toBe("2027-01-07");
    expect(move(days("2026-12-30"), days("2026-12-30", "2027-01-02"))).toBe("2026-12-28");
    // Two days earlier would end sign-ups that were still open.
    expect(move(days("2026-12-30"), days("2026-12-25"))).toBe(TODAY);
    expect(move(null, days("2027-01-09"))).toBe("2027-01-08");
    expect(move(null, days("2026-12-01", "2026-12-03"))).toBe("2026-12-03");
  });

  it("never ends after the event", () => {
    expect(
      movedLastDay({
        lastDay: "2027-01-03",
        from: days("2027-01-02", "2027-01-03"),
        to: days("2027-01-09"),
        today: TODAY,
      }),
    ).toBe("2027-01-09");
  });

  it("is refused after the event and in the past, unless it was already saved", () => {
    expect(refusal("2026-12-30")).toBeNull();
    expect(refusal("2026-12-31")).toBe(
      "Prijave mogu trajati najduže do posljednjeg dana događaja.",
    );
    expect(refusal("2026-12-20")).toBe("Datum je prošao. Provjerite godinu.");
    expect(refusal("2026-12-20", "2026-12-20")).toBeNull();
  });
});

describe("names on the public list", () => {
  it.each([
    ["Ahmed Hodžić", "A. H."],
    ["Džemila Begić Ljubović", "Dž. Lj."],
    ["NJEGOŠ dženanović", "Nj. Dž."],
    ["ćamil šabić-hodžić", "Ć. Š."],
    ["Ahmed", "A."],
    ["(Hadži) Ahmed 123", "H. A."],
    ["\u{1C4}enan \u{1C9}ubić", "Dž. Lj."],
  ])("shortens %s to %s", (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });

  it("shows a full name only once it is approved", () => {
    expect(shown("hidden", true)).toBeNull();
    expect(shown("initials")).toBe("A. H.");
    expect(shown("full")).toBe("A. H.");
    expect(shown("full", true)).toBe("Ahmed Hodžić");
  });
});
