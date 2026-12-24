import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

import { signupHref, signupLinkHref } from "#app/features/posts/post-routes";
import type { SignupCard, SignupView } from "#app/features/posts/signups/signup-view";
import { addDaysToYmd, getTodayYmd } from "#app/lib/date";
import { MINUTE_MS } from "#app/lib/time";
import { action, loader } from "#app/routes/_public.dolazim.$postId";
import { loader as linkLoader } from "#app/routes/dolazim.link.$token";
import { prisma } from "#app/server/db.server";
import { honeypotToken } from "#app/server/honeypot.server";

import { createEventSignup, createOpenEvent } from "../../../factories";
import { expectData, expectResponse, payloadOf, statusOf } from "../../../helpers/action-result";
import { withHoneypot } from "../../../helpers/honeypot";
import { callAction, callLoader, testUrl } from "../../../helpers/route";

const TODAY = getTodayYmd();
const TOMORROW = addDaysToYmd(TODAY, 1);

type Reply = {
  requested: { kind: SignupView["kind"]; id?: string };
  notice: string | null;
  result: { error?: Record<string, string[]>; initialValue?: Record<string, string> } | null;
  saved: SignupCard | null;
};

function open(postId: string, { cookie }: { cookie?: string } = {}) {
  return callLoader(loader, {
    url: testUrl(signupHref(postId)),
    params: { postId },
    cookie,
  });
}

function send(
  postId: string,
  fields: Record<string, string>,
  { cookie, ip = "10.0.0.1" }: { cookie?: string; ip?: string } = {},
) {
  const formData = withHoneypot(new FormData());

  for (const [name, value] of Object.entries(fields)) formData.set(name, value);

  return callAction(action, {
    url: testUrl(signupHref(postId)),
    params: { postId },
    formData,
    cookie,
    headers: { "Fly-Client-IP": ip },
  });
}

const signUp = (name: string, people = "1") => ({
  intent: "signup-add",
  createId: randomUUID(),
  name,
  people,
});

function rememberedCookie(result: unknown): string {
  const { init } = result as { init: { headers: Record<string, string> } };

  return init.headers["Set-Cookie"]!.split(";", 1)[0]!;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the sign-up page", () => {
  it("shows a sign-up only to the browser that sent it", async () => {
    const { id } = await createOpenEvent({ namesPublic: true });
    const sent = await send(id, {
      ...signUp("Amar Hodžić", "3"),
      onPublicList: "on",
      listedAs: "initials",
    });
    const cookie = rememberedCookie(sent);

    expect(payloadOf<Reply>(sent)).toMatchObject({
      requested: { kind: "overview" },
      saved: { name: "Amar Hodžić", people: 3, nameDisplay: "initials", nameApproved: false },
    });

    const own = expectData(await open(id, { cookie }));

    expect(own.own).toMatchObject([{ name: "Amar Hodžić", people: 3 }]);

    const others = expectData(await open(id));

    expect(others.own).toEqual([]);
    expect(JSON.stringify(others)).not.toContain("Amar");
    expect(others.attendees).toMatchObject({ people: 3, listed: [{ name: "A. H.", people: 3 }] });
  });

  it("does not tell how many people come while the list is not public", async () => {
    const { id: postId } = await createOpenEvent({ capacity: 10 });
    const { id } = await createEventSignup({ postId, people: 3 });
    const page = async () => ({ ...expectData(await open(postId)), newSignup: null });
    const threeOfTen = await page();

    await prisma.postSignups.update({ where: { postId }, data: { capacity: 50 } });
    await prisma.eventSignup.update({ where: { id }, data: { people: 43 } });

    // Seven places are left both times, and that is all a visitor may know.
    expect(threeOfTen.state).toEqual({ kind: "open", placesLeft: 7 });
    expect(await page()).toEqual(threeOfTen);
  });

  it("gives nobody else's sign-up to a visitor who copies it from the public list", async () => {
    const { id } = await createOpenEvent({ namesPublic: true });

    await send(id, {
      ...signUp("Amar Hodžić", "3"),
      onPublicList: "on",
      listedAs: "initials",
    });
    const { attendees } = expectData(await open(id));

    expect(Object.keys(attendees!.listed[0]!)).toEqual(["name", "people"]);
  });

  it("remembers a second person who signs up in the same browser", async () => {
    const { id } = await createOpenEvent();
    const first = await send(id, signUp("Amar"));
    const second = await send(id, signUp("Dedo"), { cookie: rememberedCookie(first) });

    expect(expectData(await open(id, { cookie: rememberedCookie(second) })).own).toMatchObject([
      { name: "Amar" },
      { name: "Dedo" },
    ]);
  });

  it("changes and cancels a sign-up only with its cookie", async () => {
    const { id } = await createOpenEvent();
    const sent = await send(id, signUp("Amar"));
    const cookie = rememberedCookie(sent);
    const someoneElse = { cookie: rememberedCookie(await send(id, signUp("Benjamin"))) };
    const signupId = payloadOf<Reply>(sent).saved!.id;
    const change = { intent: "signup-change", id: signupId, name: "Amar Hodžić", people: "2" };

    for (const visitor of [{}, someoneElse]) {
      const refused = await send(id, change, visitor);

      expect(statusOf(refused)).toBe(404);
      expect(payloadOf<Reply>(refused).notice).toBe("Izmjena nije sačuvana.");
      await send(id, { intent: "signup-cancel", id: signupId }, visitor);
    }

    const saved = () => prisma.eventSignup.findUnique({ where: { id: signupId } });

    expect(await saved()).toMatchObject({ name: "Amar", people: 1 });

    await send(id, change, { cookie });
    expect(await saved()).toMatchObject({ name: "Amar Hodžić", people: 2 });

    await send(id, { intent: "signup-cancel", id: signupId }, { cookie });
    expect(await saved()).toBeNull();
  });

  it("keeps what was typed when the places run out meanwhile", async () => {
    const { id } = await createOpenEvent({ capacity: 3 });

    await createEventSignup({ postId: id, people: 2 });
    const result = await send(id, signUp("Amar", "2"));

    expect(statusOf(result)).toBe(409);
    expect(payloadOf<Reply>(result)).toMatchObject({
      requested: { kind: "new" },
      result: {
        initialValue: { name: "Amar", people: "2" },
        error: { people: [expect.stringMatching(/^Nema dovoljno slobodnih mjesta\./)] },
      },
    });
  });

  it("says why when an editor closes the sign-ups while someone types", async () => {
    const { id } = await createOpenEvent({ closedAt: new Date() });
    const result = await send(id, signUp("Amar"));

    expect(statusOf(result)).toBe(409);
    expect(payloadOf<Reply>(result).notice).toBe(
      "Prijava nije sačuvana, jer se stanje u međuvremenu promijenilo.",
    );
  });

  it("asks to send a form again when the page was open for too long", async () => {
    const { id } = await createOpenEvent();

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() - 16 * MINUTE_MS });
    const old = honeypotToken();

    vi.useRealTimers();
    const result = await send(id, { ...signUp("Amar"), ...old });

    expect(statusOf(result)).toBe(400);
    expect(payloadOf<Reply>(result)).toMatchObject({
      notice: "Stranica je dugo bila otvorena. Provjerite podatke i pošaljite ih ponovo.",
      result: { initialValue: { name: "Amar" } },
    });
    expect(await prisma.eventSignup.count()).toBe(0);
  });

  it("lets a whole mosque sign up from one address, but not a machine", async () => {
    const { id } = await createOpenEvent();
    const statuses: number[] = [];

    for (let index = 0; index < 61; index += 1) {
      const result = await send(id, signUp(`Osoba ${index}`), { ip: "10.9.9.9" });

      statuses.push(statusOf(result));
    }

    expect(statuses.slice(0, 60)).toEqual(Array.from({ length: 60 }, () => 200));
    expect(statuses.at(-1)).toBe(429);
  });

  it("lists people as everyone may see them, and nobody once the event has passed", async () => {
    const { id: postId } = await createOpenEvent({ namesPublic: true });

    const nameApprovedAt = new Date();
    const full = { postId, nameDisplay: "full" } as const;

    await createEventSignup({ ...full, name: "Šaban Ćatić", nameApprovedAt });
    await createEventSignup({ ...full, name: "Ćamil Begić", nameApprovedAt, people: 4 });
    await createEventSignup({ ...full, name: "Bez Odobrenja", people: 2 });
    await createEventSignup({ postId, name: "Džemila Hodžić", nameDisplay: "initials" });
    await createEventSignup({ postId, name: "Skriveni Čovjek", nameApprovedAt });

    const page = expectData(await open(postId));

    expect(page.attendees).toMatchObject({
      people: 9,
      listed: [
        { name: "B. O.", people: 2 },
        { name: "Ćamil Begić", people: 4 },
        { name: "Dž. H.", people: 1 },
        { name: "Šaban Ćatić", people: 1 },
      ],
    });
    expect(JSON.stringify(page)).not.toMatch(/Skriveni|Odobrenja|Džemila/);

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 3 * 24 * 60 * MINUTE_MS });
    expect(expectData(await open(postId))).toMatchObject({
      state: { kind: "finished" },
      attendees: null,
    });
  });

  it("takes one sign-up for an event with several days and lists every day", async () => {
    const dayAfter = addDaysToYmd(TODAY, 2);
    const { id } = await createOpenEvent({ days: [dayAfter, TOMORROW] });

    await send(id, signUp("Amar", "2"));

    expect(expectData(await open(id))).toMatchObject({
      events: [{ day: TOMORROW }, { day: dayAfter }],
      endsOn: dayAfter,
      calendar: null,
    });
    expect(await prisma.eventSignup.count()).toBe(1);
  });

  it("does not exist for a draft and leads to the post when nobody can sign up", async () => {
    const draft = await createOpenEvent({ post: { status: "draft", slug: "iftar" } });

    await expect(open(draft.id)).rejects.toSatisfy((error) => {
      expectResponse(error, 404);

      return true;
    });
    await expect(send(draft.id, signUp("Amar"))).rejects.toMatchObject({ status: 404 });
    expect(await prisma.eventSignup.count()).toBe(0);

    await prisma.post.updateMany({ data: { status: "published" } });
    await prisma.postSignups.deleteMany();

    const redirect = (await open(draft.id)) as Response;

    expect(redirect.headers.get("Location")).toBe("/objave/iftar");
    await expect(send(draft.id, signUp("Amar"))).rejects.toMatchObject({ status: 404 });
  });
});

function follow(token: string) {
  return callLoader(linkLoader, { url: testUrl(signupLinkHref(token)), params: { token } });
}

describe("the secret link", () => {
  it("hands the sign-up to another browser and leaves the address", async () => {
    const { id } = await createOpenEvent();

    await createEventSignup({ postId: id, name: "Amar", token: "tajni-token" });
    const response = await follow("tajni-token");

    expect(response.headers.get("Location")).toBe(signupHref(id));

    const cookie = response.headers.get("Set-Cookie")!.split(";", 1)[0]!;

    expect(expectData(await open(id, { cookie })).own).toMatchObject([{ name: "Amar" }]);
  });

  it("opens nothing for an unknown sign-up", async () => {
    await expect(follow("nepoznat")).rejects.toMatchObject({ status: 404 });
  });
});
