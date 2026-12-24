import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createOrUpdatePostFromForm,
  setPostStatus,
} from "#app/features/posts/admin/post-admin.server";
import type { PostTypeValue } from "#app/features/posts/post-type";
import { prisma } from "#app/server/db.server";
import type * as EnvModule from "#app/server/env.server";

import {
  createEventSignup,
  createPost,
  createPostEvent,
  createPostSignups,
  createUser,
} from "../../factories";

vi.mock("#app/server/env.server", async (importOriginal) => {
  const actual = await importOriginal<typeof EnvModule>();
  const overrides = { WEB_PUSH_ENABLED: true, REMINDER_WAKE_SECRET: "r".repeat(32) };

  return { ...actual, env: () => ({ ...actual.env(), ...overrides }) };
});

const NOW = new Date("2026-12-22T10:00:00.000Z");

type EventFields = Partial<
  Record<"id" | "day" | "time" | "start" | "end" | "location" | "reminder", string>
>;

function save({
  authorId,
  postId,
  type = "dogadjaj",
  publish = true,
  events,
  signups = {},
}: {
  authorId: string;
  postId?: string;
  type?: PostTypeValue;
  publish?: boolean;
  events: EventFields[];
  signups?: Partial<Record<"enabled" | "lastDay" | "capacity" | "namesPublic", string>>;
}) {
  const formData = new FormData();

  formData.set("title", "Upis u mekteb");
  formData.set("slug", "upis-u-mekteb");
  formData.set("type", type);
  formData.set("body", "Pozivamo svu djecu.");
  if (publish) formData.set("publish", "on");
  if (postId) formData.set("id", postId);
  for (const [name, value] of Object.entries(signups)) formData.set(`signups.${name}`, value);

  for (const [index, event] of events.entries()) {
    for (const [name, value] of Object.entries(event)) {
      formData.set(`events[${index}].${name}`, value);
    }
  }

  return createOrUpdatePostFromForm({
    formData,
    authorId,
    intent: postId ? "update" : "create",
  });
}

function fieldErrors(result: unknown) {
  return (result as { data: { result: { error: Record<string, string[]> } } }).data.result.error;
}

function storedEvents(postId?: string) {
  return prisma.postEvent.findMany({
    where: { postId },
    orderBy: { day: "asc" },
    select: {
      id: true,
      day: true,
      startMinute: true,
      endMinute: true,
      afterPrayer: true,
      location: true,
    },
  });
}

const IFTAR = { day: "2027-01-10", time: "aksam" };

describe("saving the events of a post", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stores a two-day event and an event after a prayer", async () => {
    const { user } = await createUser();

    await save({
      authorId: user.id,
      events: [
        { day: "2027-01-02", time: "clock", start: "09:00", end: "13:00", location: "Mekteb" },
        { day: "2027-01-03", time: "clock", start: "09:00", location: "Mekteb" },
        { day: "2027-01-08", time: "jacija", start: "20:00" },
      ],
    });

    expect(await storedEvents()).toMatchObject([
      {
        day: new Date("2027-01-02T00:00:00.000Z"),
        startMinute: 540,
        endMinute: 780,
        afterPrayer: null,
        location: "Mekteb",
      },
      {
        day: new Date("2027-01-03T00:00:00.000Z"),
        startMinute: 540,
        endMinute: null,
        afterPrayer: null,
        location: "Mekteb",
      },
      {
        day: new Date("2027-01-08T00:00:00.000Z"),
        startMinute: null,
        endMinute: null,
        afterPrayer: "jacija",
        location: null,
      },
    ]);
  });

  it("keeps an event's id when it moves into the next year", async () => {
    const { user } = await createUser();
    const post = await createPost({ slug: "upis-u-mekteb" });
    const moved = await createPostEvent({ postId: post.id, day: "2026-12-30", startMinute: 540 });
    const cancelled = await createPostEvent({ postId: post.id, day: "2026-12-31" });

    await save({
      authorId: user.id,
      postId: post.id,
      events: [{ id: moved.id, day: "2027-01-06", time: "clock", start: "10:00" }],
    });

    const events = await storedEvents(post.id);

    expect(events).toMatchObject([
      { id: moved.id, day: new Date("2027-01-06T00:00:00.000Z"), startMinute: 600 },
    ]);
    expect(events.map(({ id }) => id)).not.toContain(cancelled.id);
  });

  it("schedules, moves and removes an event's reminder with the event", async () => {
    const { user } = await createUser();
    const post = await createPost({ slug: "upis-u-mekteb" });
    const event = await createPostEvent({ postId: post.id, day: "2027-01-05" });
    const saveEvent = (fields: EventFields) =>
      save({
        authorId: user.id,
        postId: post.id,
        events: [{ id: event.id, time: "unstated", ...fields }],
      });
    const schedule = () =>
      prisma.postEvent.findUnique({
        where: { id: event.id },
        select: { reminder: true, nextReminderAt: true },
      });

    await saveEvent({ day: "2027-01-05", reminder: "previous" });
    expect(await schedule()).toEqual({
      reminder: "previous",
      nextReminderAt: new Date("2027-01-04T17:00:00.000Z"),
    });

    await saveEvent({ day: "2027-01-09", reminder: "previous" });
    expect(await schedule()).toEqual({
      reminder: "previous",
      nextReminderAt: new Date("2027-01-08T17:00:00.000Z"),
    });

    await saveEvent({ day: "2027-01-09", reminder: "none" });
    expect(await schedule()).toEqual({ reminder: "none", nextReminderAt: null });
  });

  it("explains on its own field that a reminder is too late", async () => {
    const { user } = await createUser();
    const result = await save({
      authorId: user.id,
      events: [{ day: "2026-12-22", time: "unstated", reminder: "same" }],
    });

    expect(fieldErrors(result)).toMatchObject({
      "events[0].reminder": ["Vrijeme podsjetnika je prošlo. Odaberite drugi termin."],
    });
    expect(await prisma.post.count()).toBe(0);
  });

  it("refuses a newly entered past day on its own field and saves nothing", async () => {
    const { user } = await createUser();
    const result = await save({
      authorId: user.id,
      events: [
        { day: "2027-01-05", time: "unstated" },
        { day: "2026-01-05", time: "unstated" },
      ],
    });

    expect(fieldErrors(result)).toEqual({
      "events[1].day": ["Datum je prošao. Provjerite godinu."],
    });
    expect(await prisma.post.count()).toBe(0);
  });

  it("still saves a post whose event has passed", async () => {
    const { user } = await createUser();
    const post = await createPost({ slug: "upis-u-mekteb", title: "Stari naslov" });
    const past = await createPostEvent({ postId: post.id, day: "2026-09-12" });

    await save({
      authorId: user.id,
      postId: post.id,
      events: [{ id: past.id, day: "2026-09-12", time: "unstated", location: "Mekteb" }],
    });

    expect(await storedEvents(post.id)).toMatchObject([{ id: past.id, location: "Mekteb" }]);
    expect(await prisma.post.findUnique({ where: { id: post.id } })).toMatchObject({
      title: "Upis u mekteb",
    });
  });

  it("never changes an event that belongs to another post", async () => {
    const { user } = await createUser();
    const post = await createPost({ slug: "upis-u-mekteb" });
    const other = await createPost();
    const foreign = await createPostEvent({ postId: other.id, day: "2027-02-01" });

    await save({
      authorId: user.id,
      postId: post.id,
      events: [{ id: foreign.id, day: "2027-03-01", time: "unstated" }],
    });

    expect(await storedEvents(other.id)).toMatchObject([
      { id: foreign.id, day: new Date("2027-02-01T00:00:00.000Z") },
    ]);
    expect(await storedEvents(post.id)).toMatchObject([
      { day: new Date("2027-03-01T00:00:00.000Z") },
    ]);
  });

  it("deletes events together with their post", async () => {
    const post = await createPost();

    await createPostEvent({ postId: post.id, day: "2027-02-01" });
    await prisma.post.delete({ where: { id: post.id } });

    expect(await prisma.postEvent.count()).toBe(0);
  });

  it("starts the sign-ups of a new event with its form", async () => {
    const { user } = await createUser();
    const signups = { enabled: "on", lastDay: "2027-01-09", capacity: "50", namesPublic: "on" };

    await save({ authorId: user.id, events: [IFTAR], signups });

    expect(await prisma.postSignups.findMany()).toMatchObject([
      { lastDay: new Date("2027-01-09"), capacity: 50, namesPublic: true, closedAt: null },
    ]);
  });

  it("explains on their own fields why sign-ups cannot start", async () => {
    const { user } = await createUser();
    const late = await save({
      authorId: user.id,
      events: [IFTAR],
      signups: { enabled: "on", lastDay: "2027-01-11" },
    });
    const undated = await save({
      authorId: user.id,
      publish: false,
      events: [],
      signups: { enabled: "on", lastDay: "2027-01-09" },
    });

    expect(fieldErrors(late)).toEqual({
      "signups.lastDay": ["Prijave mogu trajati najduže do posljednjeg dana događaja."],
    });
    expect(fieldErrors(undated)).toEqual({
      "signups.enabled": ["Da biste primali prijave, upišite datum."],
    });
    expect(await prisma.post.count()).toBe(0);
  });

  describe("of a saved event", () => {
    let authorId: string;
    let postId: string;
    let eventId: string;

    beforeEach(async () => {
      const { user } = await createUser();
      const post = await createPost({ authorId: user.id, type: "dogadjaj" });

      authorId = user.id;
      postId = post.id;
      ({ id: eventId } = await createPostEvent({ postId, day: IFTAR.day }));
      await createPostSignups({ postId, lastDay: "2027-01-08", capacity: 50, closedAt: NOW });
    });

    const storedSignups = () =>
      prisma.postSignups.findUnique({ where: { postId }, include: { entries: true } });

    it("moves the last day for sign-ups with the date and keeps everything else", async () => {
      await createEventSignup({ postId, people: 4 });
      await save({ authorId, postId, events: [{ ...IFTAR, id: eventId, day: "2027-01-17" }] });

      expect(await storedSignups()).toMatchObject({
        lastDay: new Date("2027-01-15"),
        capacity: 50,
        closedAt: NOW,
        entries: [{ people: 4 }],
      });
    });

    it("keeps the sign-ups of a draft whose date is not known any more", async () => {
      await createEventSignup({ postId, people: 4 });
      await save({ authorId, postId, publish: false, events: [] });

      expect(await prisma.postEvent.count()).toBe(0);
      expect(await storedSignups()).toMatchObject({ entries: [{ people: 4 }] });

      await save({ authorId, postId, events: [{ ...IFTAR, day: "2027-02-01" }] });
      expect(await storedSignups()).toMatchObject({ lastDay: new Date("2027-01-31") });
    });

    it("counts from the start when a past event takes place again", async () => {
      await prisma.postEvent.updateMany({ data: { day: new Date("2026-12-01") } });
      await prisma.postSignups.updateMany({ data: { finalPeople: 43 } });
      await save({ authorId, postId, events: [{ ...IFTAR, id: eventId }] });

      expect(await storedSignups()).toMatchObject({ finalPeople: null });
    });

    it("changes the type only while nobody has signed up", async () => {
      const { id } = await createEventSignup({ postId, people: 2 });
      const refused = await save({ authorId, postId, type: "obavijest", events: [] });

      expect(fieldErrors(refused)).toEqual({
        type: ["Na ovaj događaj su se ljudi prijavili, pa mu ne možete promijeniti vrstu."],
      });
      expect(await prisma.postEvent.count()).toBe(1);

      await prisma.eventSignup.delete({ where: { id } });
      await save({ authorId, postId, type: "obavijest", events: [] });

      expect(await prisma.post.findMany()).toMatchObject([{ type: "obavijest" }]);
      expect(await storedSignups()).toBeNull();
    });

    it("keeps the total of a past event, whose names are deleted, by keeping its type", async () => {
      await prisma.postSignups.updateMany({ data: { finalPeople: 43 } });
      const refused = await save({ authorId, postId, type: "obavijest", events: [] });

      expect(fieldErrors(refused)).toEqual({
        type: ["Na ovaj događaj su se ljudi prijavili, pa mu ne možete promijeniti vrstu."],
      });
      expect(await storedSignups()).toMatchObject({ finalPeople: 43 });
    });
  });

  describe("by the type of the post", () => {
    const NEXT_DAY = { day: "2027-01-11", time: "unstated" };

    it.each<[string, Pick<Parameters<typeof save>[0], "type" | "events">, string]>([
      [
        "a published event without a date",
        { type: "dogadjaj", events: [] },
        "Događaj bez datuma ne može biti objavljen. Upišite datum.",
      ],
      [
        "an announcement with a date",
        { type: "obavijest", events: [NEXT_DAY] },
        "Uklonite termin ili odaberite vrstu „Događaj“.",
      ],
      [
        "an obituary with two dates",
        { type: "smrtovnica", events: [IFTAR, NEXT_DAY] },
        "Smrtovnica može imati samo termin dženaze.",
      ],
    ])("refuses %s", async (_case, post, message) => {
      const { user } = await createUser();
      const result = await save({ authorId: user.id, ...post });

      expect(fieldErrors(result)).toEqual({ events: [message] });
      expect(await prisma.post.count()).toBe(0);
    });

    it("keeps an undated event as a draft and does not publish it from a list", async () => {
      const { user } = await createUser();

      await save({ authorId: user.id, publish: false, events: [] });
      const post = await prisma.post.findFirstOrThrow();

      expect(await setPostStatus(post.id, "published", user.id)).toMatchObject({ type: "error" });
      expect(await prisma.post.findMany()).toMatchObject([{ status: "draft" }]);
    });

    it("takes no sign-ups for an obituary", async () => {
      const { user } = await createUser();
      const signups = { enabled: "on", lastDay: "2027-01-09" };

      await save({ authorId: user.id, type: "smrtovnica", events: [IFTAR], signups });

      expect(await prisma.postEvent.count()).toBe(1);
      expect(await prisma.postSignups.count()).toBe(0);
    });
  });
});
