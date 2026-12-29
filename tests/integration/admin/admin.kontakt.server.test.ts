import { href } from "react-router";

import { beforeEach, describe, expect, it } from "vitest";

import {
  getCommunityInfo,
  getPublicCommunityInfo,
  invalidateCommunityInfo,
} from "#app/features/contact/contact.server";
import { loader as projectLoader } from "#app/routes/_public.projekti.$slug";
import { loader as guideLoader } from "#app/routes/_public.vodic.$slug";
import { action as contactAction, loader as contactLoader } from "#app/routes/admin.kontakt";
import { prisma } from "#app/server/db.server";

import { createCommunityInfo, createContact, createGuide, createProject } from "../../factories";
import { expectData, payloadOf, statusOf } from "../../helpers/action-result";
import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { callAction, callLoader, testUrl } from "../../helpers/route";

const ENDPOINT = testUrl(href("/admin/kontakt"));

let context: AdminRouteContext;

beforeEach(async () => {
  ({ context } = await createAdminSession());
  invalidateCommunityInfo();
});

function send(values: Record<string, string>) {
  const formData = new FormData();

  for (const [name, value] of Object.entries(values)) formData.set(name, value);

  return callAction(contactAction, { url: ENDPOINT, formData, context });
}

async function adminContacts() {
  const { contacts } = expectData(await callLoader(contactLoader, { url: ENDPOINT, context }));

  return contacts;
}

async function publicRoles() {
  const { contacts } = await getPublicCommunityInfo();

  return contacts.map(({ role }) => role);
}

const saveAccount = (bankAccount: string, extra: Record<string, string> = {}) =>
  send({
    intent: "save-section",
    section: "bank",
    bankAccount,
    bankBeneficiary: "Džemat Test",
    ...extra,
  });

async function guideContacts(slug: string) {
  const result = await callLoader(guideLoader, {
    url: testUrl(href("/vodic/:slug", { slug })),
    params: { slug },
  });

  return expectData(result).guide.contacts;
}

async function projectContributions(slug: string) {
  const result = await callLoader(projectLoader, {
    url: testUrl(href("/projekti/:slug", { slug })),
    params: { slug },
  });

  return expectData(result).project.contributions;
}

describe("a part of the contact page", () => {
  it("is saved without touching the others and is public at once", async () => {
    await createCommunityInfo({ contactEmail: "kontakt@example.com" });
    expect(await getCommunityInfo()).toMatchObject({ aboutText: "Test džemat." });

    const result = await send({
      intent: "save-section",
      section: "about",
      showAbout: "on",
      aboutText: "Novi opis džemata",
    });

    expect(statusOf(result)).toBe(302);
    expect(await getPublicCommunityInfo()).toMatchObject({
      aboutText: "Novi opis džemata",
      contactEmail: "kontakt@example.com",
      bankAccount: "BA391290079401028494",
    });
  });

  it("can be saved before anything else is entered", async () => {
    await send({
      intent: "save-section",
      section: "reach",
      showContact: "on",
      contactEmail: "info@example.com",
    });

    expect(await getPublicCommunityInfo()).toMatchObject({
      contactEmail: "info@example.com",
      showLocation: true,
    });
  });

  it("saves a different account only with a confirmation", async () => {
    await createCommunityInfo({ bankAccount: "BA391290079401028494" });

    expect(statusOf(await saveAccount("1290079401028591"))).toBe(400);
    expect(await getCommunityInfo()).toMatchObject({ bankAccount: "BA391290079401028494" });

    // The same account, typed as a domestic number.
    expect(statusOf(await saveAccount("1290079401028494"))).toBe(302);
    expect(statusOf(await saveAccount("1290079401028591", { confirmAccountChange: "on" }))).toBe(
      302,
    );
    expect(await getCommunityInfo()).toMatchObject({ bankAccount: "1290079401028591" });
  });

  it("rejects invalid email input", async () => {
    const result = await send({
      intent: "save-section",
      section: "reach",
      contactEmail: "nije-email",
    });

    expect(statusOf(result)).toBe(400);
  });
});

describe("a contact", () => {
  const imam = { intent: "save-contact", role: "Imam", phone: "+387 61 000 001" };

  it("joins the end of the list and is public only when an editor shows it", async () => {
    await createContact({ role: "Telefon džemata" });
    expect(await publicRoles()).toEqual(["Telefon džemata"]);

    await send(imam);
    expect(await adminContacts()).toMatchObject([{ role: "Telefon džemata" }, { role: "Imam" }]);
    expect(await publicRoles()).toEqual(["Telefon džemata"]);

    const saved = await prisma.contact.findFirstOrThrow({ where: { role: "Imam" } });

    await send({ ...imam, id: saved.id, onContactPage: "on" });
    expect(await publicRoles()).toEqual(["Telefon džemata", "Imam"]);
  });

  it("changes its number in every guide at once and cannot lose it there", async () => {
    const { id } = await createContact({ onContactPage: false });

    await createGuide({ slug: "dzenaza", title: "Dženaza", contacts: { connect: { id } } });
    await createGuide({ slug: "akika", title: "Akika", contacts: { connect: { id } } });
    expect(await adminContacts()).toMatchObject([{ guides: [{}, {}] }]);

    const refused = await send({ ...imam, id, phone: "", email: "imam@example.com" });

    expect(payloadOf(refused)).toMatchObject({
      result: { error: { phone: ["Unesite broj. Posjetioci ga zovu iz upute ili s projekta."] } },
    });

    await send({ ...imam, id });
    expect(await guideContacts("dzenaza")).toMatchObject([{ phone: "+387 61 000 001" }]);
    expect(await guideContacts("akika")).toMatchObject([{ phone: "+387 61 000 001" }]);
    expect(await publicRoles()).toEqual([]);
  });

  it("takes donations for a project with its current number until it is deleted", async () => {
    const { id } = await createContact({ onContactPage: false, email: "imam@example.com" });
    const { slug } = await createProject({
      contributions: { create: { personalEnabled: true, personalContactId: id } },
    });

    expect(statusOf(await send({ ...imam, id, phone: "", email: "imam@example.com" }))).toBe(400);

    await send({ ...imam, id, name: "Primjer Osoba" });
    expect(await projectContributions(slug)).toEqual([
      {
        kind: "personal",
        role: "Imam",
        name: "Primjer Osoba",
        phone: "+387 61 000 001",
        instructions: null,
      },
    ]);

    await send({ intent: "delete-contact", id });
    expect(await projectContributions(slug)).toEqual([]);
  });

  it("can lose its number while the project does not show the donation", async () => {
    const { id } = await createContact();

    await createProject({
      contributions: { create: { personalEnabled: false, personalContactId: id } },
    });
    await send({ ...imam, id, phone: "", name: "Primjer Osoba" });

    expect(await adminContacts()).toMatchObject([{ phone: null, donations: [] }]);
  });

  it("disappears from the page and from the guides when it is deleted", async () => {
    const { id } = await createContact();

    await createGuide({ slug: "dzenaza", contacts: { connect: { id } } });
    await send({ intent: "delete-contact", id });

    expect(await publicRoles()).toEqual([]);
    expect(await guideContacts("dzenaza")).toEqual([]);
  });

  it("is saved as a new one when someone else deleted it meanwhile", async () => {
    await send({ ...imam, id: "deleted-meanwhile" });

    expect(await adminContacts()).toMatchObject([{ role: "Imam", phone: "+387 61 000 001" }]);
  });

  it("follows the order an editor sets", async () => {
    const first = await createContact({ role: "Imam", position: 0 });
    const second = await createContact({ role: "Odbor džemata", position: 1 });

    await publicRoles();
    await send({ intent: "reorder", order: [second.id, first.id].join(",") });

    expect(await publicRoles()).toEqual(["Odbor džemata", "Imam"]);
  });

  it("added while it is being chosen needs a number and does not leave the page", async () => {
    const fromPicker = { ...imam, intent: "save-contact-from-picker" };

    expect(statusOf(await send({ ...fromPicker, phone: "", name: "Primjer Osoba" }))).toBe(400);

    const saved = expectData(await send(fromPicker));

    const [contact] = await adminContacts();

    expect(contact).toMatchObject({ role: "Imam" });
    expect(saved).toMatchObject({ contactId: contact?.id });
  });
});
