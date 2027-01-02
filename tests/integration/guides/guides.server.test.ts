import { href } from "react-router";

import { beforeEach, describe, expect, it } from "vitest";

import { newGuideHref, OTHER_TOPIC } from "#app/features/guides/guide-routes";
import { loader as layoutLoader } from "#app/routes/_public";
import { loader as oldQuestionsLoader } from "#app/routes/_public.pitanja-i-odgovori._index";
import { loader as publicListLoader } from "#app/routes/_public.vodic._index";
import { loader as publicGuideLoader } from "#app/routes/_public.vodic.$slug";
import { action as listAction, loader as listLoader } from "#app/routes/admin.vodic._index";
import { action as guideAction } from "#app/routes/admin.vodic.$id";
import { action as createAction, loader as newGuideLoader } from "#app/routes/admin.vodic.novi";
import { loader as sitemapLoader } from "#app/routes/sitemap[.]xml";
import { prisma } from "#app/server/db.server";

import { createContact, createGuide } from "../../factories";
import { expectData, expectResponse, payloadOf, statusOf } from "../../helpers/action-result";
import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { callAction, callLoader, testUrl } from "../../helpers/route";

const COMPLETE = {
  title: "Kako platiti članarinu",
  summary: "Koliko iznosi i kome se plaća.",
  body: "<p>Javite se odboru.</p><script>alert(1)</script>",
  reviewedOn: "2026-01-15",
};

let context: AdminRouteContext;

beforeEach(async () => {
  ({ context } = await createAdminSession());
});

function form(values: Record<string, string>) {
  const formData = new FormData();

  for (const [name, value] of Object.entries(values)) formData.set(name, value);

  return formData;
}

const create = (values: Record<string, string>, address = href("/admin/vodic/novi")) =>
  callAction(createAction, {
    url: testUrl(address),
    formData: form(values),
    context,
  });

const onGuide = (id: string, values: Record<string, string>) =>
  callAction(guideAction, {
    url: testUrl(href("/admin/vodic/:id", { id })),
    params: { id },
    formData: form(values),
    context,
  });

const openGuide = (slug: string) =>
  callLoader(publicGuideLoader, {
    url: testUrl(href("/vodic/:slug", { slug })),
    params: { slug },
  });

const publicTitles = async () => {
  const result = await callLoader(publicListLoader, { url: testUrl(href("/vodic")) });

  return expectData(result).guides.map(({ title }) => title);
};

const navigation = async () => {
  const result = await callLoader(layoutLoader, { url: testUrl("/") });

  return expectData(result).navigation;
};

const onlyGuide = () => prisma.guide.findFirstOrThrow({ include: { contacts: true } });

describe("a guide", () => {
  it("lets editors choose callable contacts without disclosing private details or shared settings", async () => {
    const editor = await createAdminSession({ roleIds: ["editor"] });
    const { id, name, phone, role } = await createContact({
      onContactPage: false,
      email: "contact@example.test",
      note: "Private",
    });

    await createContact({ phone: null });
    const page = expectData(
      await callLoader(newGuideLoader, {
        url: testUrl(href("/admin/vodic/novi")),
        context: editor.context,
      }),
    );

    expect(page.canEditContacts).toBe(false);
    expect(page.contacts).toEqual([{ id, name, phone, role }]);
  });

  it("stays out of sight as a draft and opens once it is published", async () => {
    await create(COMPLETE);
    const { id, slug } = await onlyGuide();

    expect(slug).toBe("kako-platiti-clanarinu");
    expect(await publicTitles()).toEqual([]);
    expect(await navigation()).toMatchObject({ hasGuides: false });
    expectResponse(await openGuide(slug).catch((error: unknown) => error), 404);

    await onGuide(id, { intent: "save", ...COMPLETE, publish: "on" });

    expect(await publicTitles()).toEqual(["Kako platiti članarinu"]);
    expect(await navigation()).toMatchObject({ hasGuides: true });
    expect(expectData(await openGuide(slug)).guide).toMatchObject({
      body: "<p>Javite se odboru.</p>",
      contacts: [],
    });
    const sitemap = await sitemapLoader();

    expect(await sitemap.text()).toContain("/vodic/kako-platiti-clanarinu</loc>");
  });

  it("is not published while a place for local information is empty", async () => {
    const body = "<p>Članarina iznosi [Dopuniti: iznos].</p>";
    const result = await create({ ...COMPLETE, body, publish: "on" });

    expect(statusOf(result)).toBe(400);
    expect(payloadOf(result)).toMatchObject({
      result: { error: { body: [expect.stringContaining("[Dopuniti: …]")] } },
    });
    expect(await prisma.guide.count()).toBe(0);
  });

  it("cannot lose what visitors need while it is public", async () => {
    const { id } = await createGuide();

    expect(statusOf(await onGuide(id, { intent: "save", ...COMPLETE, summary: "" }))).toBe(400);
    expect(await onlyGuide()).toMatchObject({ summary: "Kratko o uputi." });
  });

  it("keeps its address after the first publication", async () => {
    const draft = await createGuide({ slug: "stari-naslov", visibility: "draft" });

    await onGuide(draft.id, { intent: "save", ...COMPLETE, title: "Prvi naslov", publish: "on" });
    expect(await onlyGuide()).toMatchObject({ slug: "prvi-naslov" });

    await onGuide(draft.id, { intent: "hide" });
    await onGuide(draft.id, { intent: "save", ...COMPLETE, title: "Drugi naslov" });
    expect(await onlyGuide()).toMatchObject({
      slug: "prvi-naslov",
      title: "Drugi naslov",
      visibility: "hidden",
    });
    expectResponse(await openGuide("prvi-naslov").catch((error: unknown) => error), 404);
  });

  it("shows the chosen contacts in the order of the contact list", async () => {
    const board = await createContact({ role: "Odbor džemata", position: 1 });
    const imam = await createContact({ role: "Imam", position: 0, onContactPage: false });
    const { id, slug } = await createGuide({ contacts: { connect: { id: board.id } } });

    const save = (...contactIds: string[]) => {
      const formData = form({ intent: "save", ...COMPLETE });

      for (const contactId of contactIds) formData.append("contacts", contactId);

      return callAction(guideAction, {
        url: testUrl(href("/admin/vodic/:id", { id })),
        params: { id },
        formData,
        context,
      });
    };

    const roles = async () =>
      expectData(await openGuide(slug)).guide.contacts.map(({ role }) => role);

    await save(board.id, imam.id);
    expect(await roles()).toEqual(["Imam", "Odbor džemata"]);

    await save(imam.id);
    expect(await roles()).toEqual(["Imam"]);
  });

  it("leaves out a contact that lost its number or was deleted while it was being chosen", async () => {
    const silent = await createContact({ phone: null, note: "- Prvi" });

    await create({ ...COMPLETE, contacts: silent.id });
    await create({ ...COMPLETE, contacts: "deleted-meanwhile" });

    expect(await prisma.guide.count({ where: { contacts: { none: {} } } })).toBe(2);
  });

  it("keeps the contacts when it is deleted", async () => {
    const contact = await createContact();
    const { id } = await createGuide({ contacts: { connect: { id: contact.id } } });

    await onGuide(id, { intent: "delete" });

    expect(await prisma.guide.count()).toBe(0);
    expect(await prisma.contact.count()).toBe(1);
  });

  it("remembers the prepared topic it started from, also under another title", async () => {
    await create({ ...COMPLETE, title: "Dženaza" }, newGuideHref("smrtni-slucaj"));
    await create({ ...COMPLETE, title: "Bajramski paketići" }, newGuideHref(OTHER_TOPIC));

    const { guides } = expectData(
      await callLoader(newGuideLoader, { url: testUrl(href("/admin/vodic/novi")), context }),
    );

    expect(guides).toMatchObject([
      { title: "Dženaza", topic: "smrtni-slucaj" },
      { title: "Bajramski paketići", topic: null },
    ]);
  });
});

it("guides follow the order an editor sets", async () => {
  const [first, second, third] = [
    await createGuide({ title: "Akika", position: 0 }),
    await createGuide({ title: "Mekteb", position: 1 }),
    await createGuide({ title: "Vjenčanje", position: 2 }),
  ];

  await callAction(listAction, {
    url: testUrl(`${href("/admin/vodic")}?index`),
    formData: form({ intent: "reorder", order: [third.id, first.id, second.id].join(",") }),
    context,
  });

  const { guides } = expectData(
    await callLoader(listLoader, { url: testUrl(href("/admin/vodic")), context }),
  );

  expect(guides.map(({ title }) => title)).toEqual(["Vjenčanje", "Akika", "Mekteb"]);
  expect(await publicTitles()).toEqual(["Vjenčanje", "Akika", "Mekteb"]);
});

it("old links to the questions open the guide on the same page of questions", () => {
  const response = callLoader(oldQuestionsLoader, {
    url: testUrl("/pitanja-i-odgovori?page=2"),
  });

  expectResponse(response, 301);
  expect(response.headers.get("Location")).toBe("/vodic?page=2");
});
