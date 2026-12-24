import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";

import { settingsVersion, signupVersion } from "#app/features/posts/admin/signup-version";
import {
  adminEventHref,
  adminEventQrHref,
  adminEventsHref,
  signupHref,
} from "#app/features/posts/post-routes";
import { addDaysToYmd, getTodayYmd } from "#app/lib/date";
import { loader as adminLoader } from "#app/routes/admin";
import { loader as listLoader } from "#app/routes/admin.dogadjaji._index";
import { action, loader } from "#app/routes/admin.dogadjaji.$id";
import { loader as qrLoader } from "#app/routes/admin.dogadjaji.$id_.qr";
import { prisma } from "#app/server/db.server";

import { createEventSignup, createOpenEvent, createPost, createPostEvent } from "../../factories";
import { payloadOf, statusOf } from "../../helpers/action-result";
import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { callAction, callLoader, testUrl } from "../../helpers/route";

const TODAY = getTodayYmd();
const TOMORROW = addDaysToYmd(TODAY, 1);

describe("the editors' page of an event", () => {
  let context: AdminRouteContext;
  let postId: string;

  beforeEach(async () => {
    ({ context } = await createAdminSession());
    ({ id: postId } = await createOpenEvent({ namesPublic: true }));
  });

  function send(fields: Record<string, string>, id = postId) {
    const formData = new FormData();

    for (const [name, value] of Object.entries(fields)) formData.set(name, value);

    return callAction(action, {
      url: testUrl(adminEventHref(id)),
      params: { id },
      formData,
      context,
    });
  }

  async function openEvent(id = postId) {
    const { event } = await callLoader(loader, {
      url: testUrl(adminEventHref(id)),
      params: { id },
      context,
    });

    return event;
  }

  const entries = async () => {
    const { signups } = await openEvent();

    return signups?.entries;
  };

  const saved = () => prisma.postSignups.findUnique({ where: { postId } });

  /** The values that the form in the side panel was opened with. */
  const openedSignup = async () => signupVersion((await entries())![0]!);

  const openedSettings = async () => {
    const { signups } = await openEvent();

    return settingsVersion(signups?.settings);
  };

  it("exists only for events", async () => {
    const post = await createPost({ type: "obavijest" });

    await expect(openEvent(post.id)).rejects.toMatchObject({ status: 404 });
  });

  it("lists people by name and marks a name that appears twice", async () => {
    await createEventSignup({ postId, name: "Zerina Alić" });
    await createEventSignup({ postId, name: "hodzic ahmed" });
    await createEventSignup({ postId, name: "Ahmed Hodžić" });

    expect(await entries()).toMatchObject([
      { name: "Ahmed Hodžić", possibleDuplicate: true },
      { name: "hodzic ahmed", possibleDuplicate: true },
      { name: "Zerina Alić", possibleDuplicate: false },
    ]);
  });

  it("enters someone past the last place, once per form", async () => {
    await prisma.postSignups.update({
      where: { postId },
      data: { capacity: 2, closedAt: new Date() },
    });
    const form = {
      intent: "signup-save",
      createId: randomUUID(),
      name: "Dedo Mustafa",
      people: "15",
      onPublicList: "on",
      listedAs: "full",
    };

    await send(form);
    await send(form);

    expect(await entries()).toMatchObject([
      {
        name: "Dedo Mustafa",
        people: 15,
        enteredByEditor: true,
        nameDisplay: "full",
        nameApproved: true,
      },
    ]);
  });

  it("corrects a name without changing what the person chose for the public list", async () => {
    const { id } = await createEventSignup({ postId, name: "ahmed", nameDisplay: "hidden" });

    await send({
      intent: "signup-save",
      id,
      basedOn: await openedSignup(),
      name: "Ahmed Hodžić",
      people: "2",
      onPublicList: "on",
      listedAs: "full",
    });

    expect(await entries()).toMatchObject([
      { name: "Ahmed Hodžić", people: 2, nameDisplay: "hidden", nameApproved: false },
    ]);
  });

  it("does not undo a number that changed after the sign-up was opened", async () => {
    const { id } = await createEventSignup({ postId, name: "ahmed", people: 2 });
    const correction = {
      intent: "signup-save",
      id,
      basedOn: await openedSignup(),
      name: "Ahmed Hodžić",
      people: "2",
    };

    await prisma.eventSignup.update({ where: { id }, data: { people: 5 } });
    const refused = await send(correction);

    expect(statusOf(refused)).toBe(409);
    expect(payloadOf<{ result: unknown }>(refused).result).toMatchObject({
      initialValue: { name: "Ahmed Hodžić" },
      error: {
        "": [
          "Prijava se u međuvremenu promijenila, pa vaša izmjena nije sačuvana. Zatvorite je i otvorite ponovo da vidite novo stanje.",
        ],
      },
    });
    expect(await entries()).toMatchObject([{ name: "ahmed", people: 5 }]);

    // Someone who opens it now sees the 5, so their choice counts, also when it is sent twice.
    const seen = { ...correction, basedOn: await openedSignup(), people: "4" };

    for (const _attempt of ["first", "repeated"]) expect(statusOf(await send(seen))).toBe(302);
    expect(await entries()).toMatchObject([{ name: "Ahmed Hodžić", people: 4 }]);
  });

  it("approves only full names that the editor has seen", async () => {
    const seen = await createEventSignup({ postId, name: "Amar", nameDisplay: "full" });
    const changed = await createEventSignup({ postId, name: "Benjamin", nameDisplay: "full" });

    await createEventSignup({ postId, name: "Ceca", nameDisplay: "initials" });
    const seenAt = String(seen.updatedAt.getTime() + 1000);

    await prisma.eventSignup.update({
      where: { id: changed.id },
      data: { name: "Uvreda", updatedAt: new Date(Number(seenAt) + 1) },
    });
    await send({ intent: "signup-approve-all", seenAt });

    expect(await entries()).toMatchObject([
      { name: "Amar", nameApproved: true },
      { name: "Ceca", nameApproved: false },
      { name: "Uvreda", nameApproved: false },
    ]);

    await expect(send({ intent: "signup-approve", id: changed.id, seenAt })).resolves.toMatchObject(
      { toast: { type: "error" } },
    );
  });

  it("confirms an approval also when someone else already gave it", async () => {
    const { id } = await createEventSignup({ postId, name: "Amar", nameDisplay: "full" });
    const approval = { intent: "signup-approve", id, seenAt: String(Date.now() + 1000) };

    for (const _editor of ["first", "second"]) {
      expect(await send(approval)).toMatchObject({
        toast: { type: "success", description: "Puno ime je odobreno." },
      });
    }
  });

  it("says that sign-ups are off when someone else turned them off before the change", async () => {
    await send({ intent: "signup-turn-off" });

    expect(await send({ intent: "signup-reopen" })).toMatchObject({
      toast: { type: "error", description: "Događaj više ne prima prijave." },
    });
  });

  it("refuses a full name but keeps the initials, or takes the person off the list", async () => {
    const { id } = await createEventSignup({ postId, name: "Nadimak", nameDisplay: "full" });

    await send({ intent: "signup-refuse", id });
    expect(await entries()).toMatchObject([{ nameDisplay: "initials", nameApproved: false }]);

    await send({ intent: "signup-unlist", id });
    expect(await entries()).toMatchObject([{ nameDisplay: "hidden", nameApproved: false }]);
  });

  it("closes and reopens sign-ups and changes their rules", async () => {
    await send({ intent: "signup-close" });
    expect(await openEvent()).toMatchObject({ signups: { state: { kind: "closed" } } });
    await send({ intent: "signup-reopen" });
    await send({
      intent: "signup-settings",
      basedOn: await openedSettings(),
      lastDay: TOMORROW,
      capacity: "40",
    });

    expect(await openEvent()).toMatchObject({
      signups: {
        state: { kind: "open", placesLeft: 40 },
        settings: { lastDay: TOMORROW, capacity: 40, namesPublic: false },
      },
    });
  });

  it("does not turn on a public list that someone turned off after the rules were opened", async () => {
    const rules = {
      intent: "signup-settings",
      basedOn: await openedSettings(),
      lastDay: TOMORROW,
      capacity: "",
      namesPublic: "on",
    };

    await prisma.postSignups.update({ where: { postId }, data: { namesPublic: false } });
    const refused = await send(rules);

    expect(statusOf(refused)).toBe(409);
    expect(payloadOf<{ result: unknown }>(refused).result).toMatchObject({
      error: {
        "": [
          "Postavke su se u međuvremenu promijenile, pa vaša izmjena nije sačuvana. Zatvorite ih i otvorite ponovo da vidite novo stanje.",
        ],
      },
    });
    expect(await openEvent()).toMatchObject({
      signups: { settings: { lastDay: TODAY, namesPublic: false } },
    });

    await send({ ...rules, basedOn: await openedSettings() });
    expect(await openEvent()).toMatchObject({
      signups: { settings: { lastDay: TOMORROW, namesPublic: true } },
    });
  });

  it("does not turn sign-ups on again after someone turned them off", async () => {
    const basedOn = await openedSettings();

    await send({ intent: "signup-turn-off" });
    await send({ intent: "signup-settings", basedOn, lastDay: TOMORROW, capacity: "" });

    expect(await saved()).toBeNull();
  });

  it("refuses a last day after the event on its own field", async () => {
    const refused = await send({
      intent: "signup-settings",
      basedOn: await openedSettings(),
      lastDay: addDaysToYmd(TODAY, 2),
      capacity: "",
    });

    expect(payloadOf<{ result: unknown }>(refused).result).toMatchObject({
      error: { lastDay: ["Prijave mogu trajati najduže do posljednjeg dana događaja."] },
    });
  });

  it("turns sign-ups off only while nobody has signed up", async () => {
    const { id } = await createEventSignup({ postId });

    await send({ intent: "signup-turn-off" });
    expect(await saved()).not.toBeNull();

    await prisma.eventSignup.delete({ where: { id } });
    await send({ intent: "signup-turn-off" });
    expect(await saved()).toBeNull();
  });

  it("keeps the total of a past event when someone turns its sign-ups off", async () => {
    await prisma.postSignups.update({ where: { postId }, data: { finalPeople: 43 } });
    await send({ intent: "signup-turn-off" });

    expect(await saved()).toMatchObject({ finalPeople: 43 });
  });

  it("turns sign-ups on only for an event that is still ahead", async () => {
    const settings = { intent: "signup-settings", basedOn: "", lastDay: TODAY, capacity: "" };
    const undated = await createPost({ type: "dogadjaj", status: "draft" });
    const past = await createPost({ type: "dogadjaj" });

    await createPostEvent({ postId: past.id, day: addDaysToYmd(TODAY, -1) });
    await send(settings, undated.id);
    await send(settings, past.id);
    expect(await prisma.postSignups.findMany()).toMatchObject([{ postId }]);

    await createPostEvent({ postId: undated.id, day: TOMORROW });
    await send(settings, undated.id);
    expect(await prisma.postSignups.count()).toBe(2);
  });

  it("touches only sign-ups of the event in the address", async () => {
    const other = await createPost({ title: "Druga", slug: "druga", type: "dogadjaj" });
    const { id } = await createEventSignup({ postId, name: "Amar", nameDisplay: "full" });

    await send({ intent: "signup-delete", id }, other.id);
    await send({ intent: "signup-approve", id, seenAt: String(Date.now()) }, other.id);
    await send({ intent: "signup-unlist", id }, other.id);
    await send({ intent: "signup-save", id, name: "Neko", people: "9" }, other.id);

    expect(await entries()).toMatchObject([
      { name: "Amar", people: 1, nameDisplay: "full", nameApproved: false },
    ]);

    await send({ intent: "signup-delete", id });
    expect(await entries()).toEqual([]);
  });

  it("deletes the event with its sign-ups and returns to the list, also a second time", async () => {
    await createEventSignup({ postId });

    for (const _editor of ["first", "second"]) {
      const response = (await send({ intent: "delete" })) as Response;

      expect(response.headers.get("Location")).toBe(adminEventsHref());
      expect(await prisma.post.count()).toBe(0);
      expect(await prisma.eventSignup.count()).toBe(0);
    }
  });

  it("says that the event is gone when someone else deleted it before the change", async () => {
    await prisma.post.delete({ where: { id: postId } });

    const settings = { intent: "signup-settings", lastDay: TODAY, capacity: "" };

    await expect(send({ intent: "publish" })).rejects.toMatchObject({ status: 404 });
    await expect(send(settings)).rejects.toMatchObject({ status: 404 });
  });

  it("gives a printed code that opens the sign-up page, and none without sign-ups", async () => {
    const openPoster = () =>
      callLoader(qrLoader, {
        url: testUrl(adminEventQrHref(postId)),
        params: { id: postId },
        context,
      });

    const { poster } = await openPoster();

    expect(new URL(poster.url).pathname).toBe(signupHref(postId));
    await send({ intent: "signup-turn-off" });
    await expect(openPoster()).rejects.toMatchObject({ status: 404 });
  });

  it("counts full names that wait, in the list and the menu, until the event passes", async () => {
    await createEventSignup({ postId, people: 3, nameDisplay: "full" });
    await createEventSignup({ postId, nameDisplay: "initials" });

    const waiting = async () => {
      const { events } = await callLoader(listLoader, { url: testUrl(adminEventsHref()), context });
      const menu = await callLoader(adminLoader, { url: testUrl(adminEventsHref()), context });

      return [events[0]?.waitingNames, menu.waitingNameCount];
    };

    const { events } = await callLoader(listLoader, { url: testUrl(adminEventsHref()), context });

    expect(events).toMatchObject([
      { id: postId, dates: [{ day: TOMORROW }], signups: { people: 4, capacity: null } },
    ]);
    expect(await waiting()).toEqual([1, 1]);

    await prisma.postEvent.updateMany({ data: { day: new Date(addDaysToYmd(TODAY, -1)) } });
    expect(await waiting()).toEqual([0, 0]);
  });
});
