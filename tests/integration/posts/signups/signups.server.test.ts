import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { describe, expect, it } from "vitest";

import { getAdminEvent } from "#app/features/posts/admin/event-admin.server";
import {
  addSignup,
  changeSignup,
  deleteOldSignups,
  findSignupPostId,
  getAttendees,
  getOwnSignups,
  type SaveSignupResult,
} from "#app/features/posts/signups/signups.server";
import { addDaysToYmd, getTodayYmd } from "#app/lib/date";
import { prisma } from "#app/server/db.server";

import { createEventSignup, createOpenEvent } from "../../../factories";

const TODAY = getTodayYmd();
const daysAgo = (days: number) => addDaysToYmd(TODAY, -days);

type EventOptions = Parameters<typeof createOpenEvent>[0];

async function openEvent(options?: EventOptions) {
  const { id } = await createOpenEvent(options);

  return id;
}

function add(postId: string, name: string, people = 1, id: string = randomUUID()) {
  return addSignup({ id, postId, values: { name, people, nameDisplay: "hidden" } });
}

async function peopleOf(postId: string) {
  const { _sum } = await prisma.eventSignup.aggregate({
    where: { postId },
    _sum: { people: true },
  });

  return _sum.people ?? 0;
}

function tokenOf(result: SaveSignupResult) {
  return result.kind === "saved" ? result.signup.token : null;
}

describe("signing up", () => {
  it("never gives the last places twice when several people take them together", async () => {
    const postId = await openEvent({ capacity: 5 });

    const results = await Promise.all(
      ["Amar", "Benjamin", "Ceca", "Damir"].map((name) => add(postId, name, 2)),
    );

    expect(results.filter(({ kind }) => kind === "saved")).toHaveLength(2);
    expect(results).toContainEqual({
      kind: "refused",
      message:
        "Nema dovoljno slobodnih mjesta. Broj može biti najviše 1. Za više osoba javite se odboru.",
    });
    expect(await peopleOf(postId)).toBe(4);
  });

  it("saves a repeated submission once and gives back the same sign-up", async () => {
    const postId = await openEvent();
    const submission = randomUUID();

    const [first, second] = await Promise.all([
      add(postId, "Amar Hodžić", 3, submission),
      add(postId, "Amar Hodžić", 3, submission),
    ]);

    expect(first).toMatchObject({ kind: "saved", signup: { id: submission, people: 3 } });
    expect(second).toMatchObject({ signup: { token: tokenOf(first) } });
    expect(await peopleOf(postId)).toBe(3);
  });

  it("takes the last choice for the public list when only that was sent again", async () => {
    const postId = await openEvent({ namesPublic: true });
    const id = randomUUID();
    const values = { name: "Amar Hodžić", people: 3 };

    await addSignup({ id, postId, values: { ...values, nameDisplay: "full" } });
    await prisma.eventSignup.update({ where: { id }, data: { nameApprovedAt: new Date() } });
    await addSignup({ id, postId, values: { ...values, nameDisplay: "hidden" } });

    expect(await prisma.eventSignup.findMany()).toMatchObject([
      { id, nameDisplay: "hidden", nameApprovedAt: null },
    ]);
  });

  it("does not overwrite the first person when the form is sent again for another", async () => {
    const postId = await openEvent();
    const submission = randomUUID();

    await add(postId, "Amar Hodžić", 3, submission);
    await add(postId, "Merjem Hodžić", 1, submission);

    const names = await prisma.eventSignup.findMany({
      select: { name: true },
      orderBy: { name: "asc" },
    });

    expect(names).toEqual([{ name: "Amar Hodžić" }, { name: "Merjem Hodžić" }]);
  });

  it.each([
    ["the last day has passed", { lastDay: addDaysToYmd(TODAY, -1) }],
    ["an editor closed it", { closedAt: new Date() }],
    ["the event has passed", { days: [addDaysToYmd(TODAY, -1)] }],
    ["every place is taken", { capacity: 0 }],
  ])("is refused when %s", async (_case, options) => {
    const postId = await openEvent(options);

    expect(await add(postId, "Amar")).toEqual({ kind: "not-open" });
    expect(await peopleOf(postId)).toBe(0);
  });

  it("keeps the name hidden when the event has no public list", async () => {
    const postId = await openEvent({ namesPublic: false });

    const result = await addSignup({
      id: undefined,
      postId,
      values: { name: "Amar Hodžić", people: 1, nameDisplay: "full" },
    });

    expect(result).toMatchObject({ signup: { nameDisplay: "hidden", nameApprovedAt: null } });
  });
});

describe("changing and cancelling", () => {
  it("lets people correct their name but not take more places after the end", async () => {
    const postId = await openEvent({ closedAt: new Date() });
    const own = await createEventSignup({ postId, name: "Amar", people: 3, token: "own" });
    const change = (people: number) =>
      changeSignup({
        id: own.id,
        postId,
        tokens: ["own"],
        values: { name: "Amar Hodžić", people, nameDisplay: "hidden" },
      });

    expect(await change(4)).toMatchObject({ kind: "refused" });
    expect(await change(2)).toMatchObject({
      kind: "saved",
      signup: { name: "Amar Hodžić", people: 2 },
    });
  });

  it("asks for a new approval only when the shown name changes", async () => {
    const postId = await openEvent({ namesPublic: true });
    const own = await createEventSignup({
      postId,
      name: "Amar Hodžić",
      nameDisplay: "full",
      nameApprovedAt: new Date(),
      token: "own",
    });
    const change = (name: string) =>
      changeSignup({
        id: own.id,
        postId,
        tokens: ["own"],
        values: { name, people: 5, nameDisplay: "full" },
      });

    const names = async () => {
      const attendees = await getAttendees(postId);

      return attendees.map(({ name }) => name);
    };

    await change("Amar Hodžić");
    expect(await names()).toEqual(["Amar Hodžić"]);

    await change("Nešto Ružno");
    expect(await names()).toEqual(["N. R."]);
  });
});

describe("deleting old sign-ups", () => {
  it("removes them on the seventh day after the last day of the event and keeps the total", async () => {
    const lastDay = daysAgo(30);
    const kept = await openEvent({ days: [daysAgo(20), daysAgo(6)], lastDay });
    const old = await openEvent({ days: [daysAgo(20), daysAgo(7)], lastDay });

    await createEventSignup({ postId: kept, name: "Još šest dana", token: "kept" });
    await createEventSignup({ postId: old, name: "Prošlo", token: "old", people: 3 });
    await createEventSignup({ postId: old, name: "Prošlo i ovo", people: 2 });

    expect(await getOwnSignups(old, ["old"])).toEqual([]);
    expect(await findSignupPostId("old")).toBeNull();
    expect(await findSignupPostId("kept")).toBe(kept);

    expect(await deleteOldSignups(new Date())).toBe(2);
    expect(await prisma.eventSignup.findMany({ select: { name: true } })).toEqual([
      { name: "Još šest dana" },
    ]);

    // The hourly run after that must not count the deleted names again.
    expect(await deleteOldSignups(new Date())).toBe(0);
    expect(await getAdminEvent(old)).toMatchObject({ signups: { people: 5, entries: [] } });
  });

  it("keeps the sign-ups of an event that has no date yet", async () => {
    const postId = await openEvent({ days: [] });

    await createEventSignup({ postId });

    expect(await deleteOldSignups(new Date())).toBe(0);
    expect(await prisma.eventSignup.count()).toBe(1);
  });

  it("leaves no trace of the name in the database file", async () => {
    const name = "Ime Koje Mora Nestati";
    const postId = await openEvent({ days: [daysAgo(7)], lastDay: daysAgo(8) });
    const isInFile = () =>
      fs.readFileSync((process.env.DATABASE_URL ?? "").replace("file:", "")).includes(name);

    await createEventSignup({ postId, name });
    expect(isInFile()).toBe(true);

    await deleteOldSignups(new Date());
    expect(isInFile()).toBe(false);
  });
});
