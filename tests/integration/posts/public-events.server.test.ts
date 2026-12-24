import { href } from "react-router";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { postEventFileHref, postHref } from "#app/features/posts/post-routes";
import { loader as publicHomeLoader } from "#app/routes/_public._index";
import { loader as publicPostLoader } from "#app/routes/_public.objave.$slug";
import { loader as eventFileLoader } from "#app/routes/resources.dogadjaji.$id.termin[.]ics";
import { prisma } from "#app/server/db.server";

import {
  createEventSignup,
  createImportantDate,
  createPost,
  createPostEvent,
  createPostSignups,
} from "../../factories";
import { callLoader, testUrl } from "../../helpers/route";

const callHomeLoader = () => callLoader(publicHomeLoader, { url: testUrl(href("/")) });

const callPostLoader = (slug: string) =>
  callLoader(publicPostLoader, {
    url: testUrl(postHref(slug)),
    params: { slug },
    pattern: "/objave/:slug",
  });

const callEventFileLoader = (id: string) =>
  callLoader(eventFileLoader, {
    url: testUrl(postEventFileHref(id)),
    params: { id },
    pattern: "/resources/dogadjaji/:id/termin.ics",
  });

async function eventFile(id: string) {
  const response = await callEventFileLoader(id);
  const text = await response.text();

  // Undo line folding the way a calendar app does.
  return { response, file: text.replaceAll("\r\n ", "") };
}

async function upcoming() {
  const { upcoming: entries } = await callHomeLoader();

  return entries.map(({ day, title }) => [day, title]);
}

describe("public events", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-31T20:00:00.000Z"), toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("knows whether there is a public event to list, also when it has passed", async () => {
    const obituary = await createPost({ type: "smrtovnica", slug: "smrtovnica" });

    await createPostEvent({ postId: obituary.id, day: "2027-01-01", afterPrayer: "podne" });
    await createPost({ type: "dogadjaj", slug: "nacrt", status: "draft" });
    expect(await callHomeLoader()).toMatchObject({ hasEvents: false });

    const trip = await createPost({ type: "dogadjaj", slug: "izlet" });

    await createPostEvent({ postId: trip.id, day: "2026-12-01" });
    expect(await callHomeLoader()).toMatchObject({ hasEvents: true });
  });

  it("merges events with important dates in order across the year boundary", async () => {
    const registration = await createPost({ title: "Upis u mekteb", slug: "upis" });
    const lecture = await createPost({ title: "Predavanje", slug: "predavanje" });

    await createPostEvent({ postId: registration.id, day: "2027-01-03", startMinute: 540 });
    await createPostEvent({ postId: registration.id, day: "2027-01-02", startMinute: 540 });
    await createPostEvent({ postId: lecture.id, day: "2026-12-31", afterPrayer: "jacija" });
    await createImportantDate({ title: "Godišnjica", date: "2020-01-02", recursYearly: true });
    await createImportantDate({ title: "Kraj godine", date: "2026-12-31" });

    expect(await upcoming()).toEqual([
      ["2026-12-31", "Kraj godine"],
      ["2026-12-31", "Predavanje"],
      ["2027-01-02", "Godišnjica"],
      ["2027-01-02", "Upis u mekteb"],
    ]);

    const result = await callHomeLoader();

    expect(result.upcoming.at(-1)).toMatchObject({
      timeLabel: "u 09:00",
      laterDays: ["2027-01-03"],
      announcement: { href: "/objave/upis" },
    });
  });

  it("moves a post to its next event the day after one passes and keeps the post", async () => {
    const post = await createPost({ title: "Upis u mekteb", slug: "upis" });

    await createPostEvent({ postId: post.id, day: "2026-12-31" });
    await createPostEvent({ postId: post.id, day: "2027-01-02" });
    expect(await upcoming()).toEqual([["2026-12-31", "Upis u mekteb"]]);

    // 00:30 on 1 January in Sarajevo, still 31 December in UTC.
    vi.setSystemTime(new Date("2026-12-31T23:30:00.000Z"));
    expect(await upcoming()).toEqual([["2027-01-02", "Upis u mekteb"]]);

    vi.setSystemTime(new Date("2027-01-03T10:00:00.000Z"));
    expect(await upcoming()).toEqual([]);

    const { post: shown } = await callPostLoader("upis");

    expect(shown.events).toMatchObject([
      { day: "2026-12-31", past: true, calendar: null },
      { day: "2027-01-02", past: true, calendar: null },
    ]);
  });

  it("offers signing up on the post and, while there is room, on the home page", async () => {
    const { id: postId } = await createPost({ title: "Iftar", slug: "iftar", type: "dogadjaj" });

    await createPostEvent({ postId, day: "2027-01-05" });
    await createPostSignups({ postId, lastDay: "2027-01-04", capacity: 1 });

    const offers = async () => {
      const [home, { post: shown }] = await Promise.all([
        callHomeLoader(),
        callPostLoader("iftar"),
      ]);

      return [home.upcoming[0]?.announcement?.signupHref, shown.signup];
    };

    const href = `/dolazim/${postId}`;
    const lastDay = "2027-01-04";

    expect(await offers()).toEqual([
      href,
      { href, lastDay, attending: 0, state: { kind: "open", placesLeft: 1 } },
    ]);

    await createEventSignup({ postId, name: "Tajno Ime" });
    expect(await offers()).toEqual([
      null,
      { href, lastDay, attending: 0, state: { kind: "full" } },
    ]);
    expect(JSON.stringify(await callPostLoader("iftar"))).not.toContain("Tajno");

    // Only an event with a public list says how many people come.
    await prisma.postSignups.update({ where: { postId }, data: { namesPublic: true } });
    expect(await offers()).toMatchObject([null, { attending: 1 }]);
    expect(JSON.stringify(await callPostLoader("iftar"))).not.toContain("Tajno");
  });

  it("does not tell how many people come while the list is not public", async () => {
    const { id: postId } = await createPost({ title: "Iftar", slug: "iftar", type: "dogadjaj" });

    await createPostEvent({ postId, day: "2027-01-05" });
    await createPostSignups({ postId, lastDay: "2027-01-04", capacity: 10 });
    const { id } = await createEventSignup({ postId, people: 3 });
    const threeOfTen = await callPostLoader("iftar");

    await prisma.postSignups.update({ where: { postId }, data: { capacity: 50 } });
    await prisma.eventSignup.update({ where: { id }, data: { people: 43 } });

    // Seven places are left both times, and that is all a visitor may know.
    expect(await callPostLoader("iftar")).toEqual(threeOfTen);
  });

  it("hides the event of an unpublished post everywhere on the next request", async () => {
    const post = await createPost({ title: "Predavanje", slug: "predavanje" });
    const event = await createPostEvent({ postId: post.id, day: "2027-01-05", startMinute: 1080 });

    expect(await upcoming()).toEqual([["2027-01-05", "Predavanje"]]);
    await expect(callEventFileLoader(event.id)).resolves.toMatchObject({ status: 200 });

    await prisma.post.update({ where: { id: post.id }, data: { status: "draft" } });

    expect(await upcoming()).toEqual([]);
    await expect(callEventFileLoader(event.id)).rejects.toMatchObject({ status: 404 });
    await expect(callPostLoader("predavanje")).rejects.toMatchObject({ status: 404 });
  });

  it("serves a calendar file with the Sarajevo hour and a link that outlives the slug", async () => {
    const post = await createPost({ title: "Akcija čišćenja", slug: "akcija" });
    const event = await createPostEvent({
      postId: post.id,
      day: "2027-07-03",
      startMinute: 540,
      endMinute: 780,
      location: "Džamija",
    });
    const { response, file } = await eventFile(event.id);

    expect(response.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toMatch(/^inline/);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(file).toContain("DTSTART:20270703T070000Z\r\nDTEND:20270703T110000Z\r\n");
    expect(file).toContain("SUMMARY:Akcija čišćenja\r\n");
    expect(file).toContain("LOCATION:Džamija\r\n");
    expect(file).toContain(`UID:${event.id}@`);
    expect(file).toContain(`/objave/otvori/${post.id}\r\n`);
  });

  it("saves an event after a prayer as a whole day named by the prayer", async () => {
    const post = await createPost({ title: "Mevlud", slug: "mevlud" });
    const event = await createPostEvent({
      postId: post.id,
      day: "2027-01-08",
      afterPrayer: "jacija",
    });
    const { file } = await eventFile(event.id);

    expect(file).toContain("DTSTART;VALUE=DATE:20270108\r\n");
    expect(file).toContain("SUMMARY:Mevlud (poslije jacije)\r\n");
    expect(file).not.toMatch(/DT(?:START|END):/);
  });
});
